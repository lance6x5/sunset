/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// Browser tests without npm: starts Chrome or Edge headless, drives it over the
// DevTools Protocol with Node's built-in WebSocket, and runs the steps in
// tests/browser/*.e2e.js. Clicks and keys are real input events. The runner
// fails on any 404, console error, or request to anything but this server.
//   node scripts/test-browser.mjs
// Set CHROME_PATH to use a specific browser.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT, startServer } from "./serve.mjs";

const SUB_PATH = "/sunset/";
const TIMEOUT_MS = 60_000;
const DRIVE_BINDING = "sunsetDrive";

const VALID_IMPORT = {
  id: "imported-radio-1",
  name: "Imported Radio",
  amountCents: 500,
  symbol: "$",
  cycle: { kind: "yearly" },
  anchor: "2027-03-01",
  category: "Music",
  trialEnd: null,
  cancelUrl: "",
  notes: "",
  colour: "#2A9CAB",
  status: "active",
  createdOn: "2026-12-04",
  lastReviewed: null,
  cancelledOn: null,
};

/** Steps run in order. "script" runs a file in the page; "reload" reloads it; "file" picks a file for an input. */
const STEPS = [
  { script: "tests/browser/flow-add.e2e.js" },
  { reload: true },
  { script: "tests/browser/flow-check.e2e.js" },
  {
    file: { selector: "#import-file", name: "bad.json", content: JSON.stringify({ app: "sunset", format: 1, subscriptions: [{ id: "x" }] }) },
  },
  { script: "tests/browser/flow-import-bad.e2e.js" },
  {
    file: {
      selector: "#import-file",
      name: "good.json",
      content: JSON.stringify({ app: "sunset", format: 1, exportedOn: "2026-12-04", subscriptions: [VALID_IMPORT] }),
    },
  },
  { script: "tests/browser/flow-import-good.e2e.js" },
];

/**
 * Each run serves the app at one address, with or without motion. The last run
 * also checks offline use, after the server is stopped.
 */
const RUNS = [
  { name: `at ${SUB_PATH} (as on GitHub Pages), with motion`, path: SUB_PATH, motion: true },
  { name: "at the root /, with motion", path: "/", motion: true },
  { name: "at the root /, reduced motion, then offline", path: "/", motion: false, offline: true },
];

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(/** @type {string} */ (p)));
  if (!found) throw new Error("No Chrome or Edge found. Set CHROME_PATH.");
  return /** @type {string} */ (found);
}

class Cdp {
  /** @param {string} wsUrl */
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", reject, { once: true });
    });
    return new Cdp(ws);
  }
  /** @param {WebSocket} ws */
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    /** @type {Map<number, { resolve: (v: any) => void, reject: (e: Error) => void }>} */
    this.pending = new Map();
    /** @type {((msg: any) => void)[]} */
    this.listeners = [];
    ws.addEventListener("message", (e) => {
      const msg = JSON.parse(String(e.data));
      if (msg.id && this.pending.has(msg.id)) {
        const p = /** @type {any} */ (this.pending.get(msg.id));
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      } else {
        for (const l of this.listeners) l(msg);
      }
    });
  }
  /** @param {string} method @param {object} [params] @returns {Promise<any>} */
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  /** @param {string} expression */
  async evaluate(expression) {
    const r = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }
  close() {
    this.ws.close();
  }
}

/** @param {number} ms */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const KEYS = /** @type {Record<string, object>} */ ({
  Enter: { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" },
  Tab: { key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 },
  Space: { key: " ", code: "Space", windowsVirtualKeyCode: 32, text: " " },
});

/**
 * Carries out one input the page asked for, with real mouse or keyboard events.
 * @param {Cdp} cdp
 * @param {{ action: string, selector?: string, text?: string, key?: string, value?: string }} cmd
 */
async function performInput(cdp, cmd) {
  const sel = JSON.stringify(cmd.selector ?? "");
  if (cmd.action === "key") {
    const k = KEYS[cmd.key ?? ""];
    if (!k) throw new Error(`unknown key ${cmd.key}`);
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", ...k });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...k });
    await sleep(60);
    return;
  }
  if (cmd.action === "choose") {
    // Date and select controls don't take typed text in every browser, so the value is set and change is fired.
    await cdp.evaluate(`(() => {
      const el = document.querySelector(${sel});
      if (!el) throw new Error("no element for " + ${sel});
      el.focus();
      el.value = ${JSON.stringify(cmd.value ?? "")};
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`);
    await sleep(60);
    return;
  }
  // Click, type and focus all start by scrolling the element into view and finding its centre.
  // A screen change runs as a View Transition, so wait for it to finish first.
  const point = await cdp.evaluate(`(async () => {
    for (let i = 0; i < 200 && document.activeViewTransition; i++) {
      await new Promise((r) => setTimeout(r, 20));
    }
    const el = document.querySelector(${sel});
    if (!el) return null;
    el.scrollIntoView({ block: "center", inline: "nearest" });
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  })()`);
  if (!point) throw new Error(`no visible element for ${cmd.selector}`);
  if (cmd.action === "focus") {
    await cdp.evaluate(`document.querySelector(${sel}).focus()`);
    return;
  }
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: point.x, y: point.y });
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: point.x, y: point.y, button: "left", clickCount: 1 });
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: point.x, y: point.y, button: "left", clickCount: 1 });
  if (cmd.action === "type") {
    await sleep(40);
    if (cmd.text) await cdp.send("Input.insertText", { text: cmd.text });
  }
  await sleep(60);
}

/**
 * Answers the page's requests for input. The page calls the binding, this runs
 * the input, and then tells the page it finished.
 * @param {Cdp} cdp
 * @param {object} msg
 */
function serveInputRequests(cdp, msg) {
  if (msg.method !== "Runtime.bindingCalled" || msg.params.name !== DRIVE_BINDING) return;
  const cmd = JSON.parse(msg.params.payload);
  performInput(cdp, cmd)
    .then(() => null, (/** @type {unknown} */ err) => (err instanceof Error ? err.message : String(err)))
    .then((error) => cdp.send("Runtime.evaluate", { expression: `window.__sunsetDone(${cmd.id}, ${JSON.stringify(error)})` }))
    .catch(() => {});
}

/**
 * Picks a file for an <input type=file>, through the DevTools DOM domain, from a
 * temporary folder outside the project.
 * @param {Cdp} cdp @param {string} selector @param {string} name @param {string} content @param {string} tmp
 */
async function chooseFile(cdp, selector, name, content, tmp) {
  const file = path.join(tmp, name);
  fs.writeFileSync(file, content);
  const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  if (!nodeId) throw new Error(`no file input for ${selector}`);
  await cdp.send("DOM.setFileInputFiles", { nodeId, files: [file] });
  await sleep(150);
}

/** @param {string} url */
async function waitForLoad(cdp, url, deadline) {
  const loaded = `document.readyState === "complete" && location.href.split("#")[0] === ${JSON.stringify(url)}`;
  while (!(await cdp.evaluate(loaded).catch(() => false))) {
    if (Date.now() > deadline) throw new Error(`page didn't load: ${url} (now at ${await cdp.evaluate("location.href + ' ' + document.readyState").catch(() => "no page")})`);
    await sleep(100);
  }
}

async function main() {
  const server = await startServer({ port: 0, base: SUB_PATH });
  const port = /** @type {import("node:net").AddressInfo} */ (server.address()).port;
  const origin = `http://127.0.0.1:${port}`;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sunset-test-files-"));

  // A throwaway browser profile outside the project, removed afterwards.
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "sunset-test-profile-"));
  const browserPath = findBrowser();
  const browser = spawn(
    browserPath,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-sync",
      "--disable-background-networking",
      "--disable-component-update",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );

  const wsUrl = await new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("Browser didn't start")), TIMEOUT_MS);
    browser.stderr.on("data", (d) => {
      buf += d;
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    browser.once("exit", (code) => reject(new Error(`Browser exited (${code})`)));
  });
  const debugPort = new URL(wsUrl).port;

  let failed = 0;
  let passed = 0;
  /** @type {string[]} */
  let problems = [];
  try {
    const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
    const page = targets.find((/** @type {any} */ t) => t.type === "page");
    const cdp = await Cdp.connect(page.webSocketDebuggerUrl);
    await cdp.send("Runtime.enable");
    await cdp.send("Page.enable");
    await cdp.send("DOM.enable");
    await cdp.send("Network.enable");
    await cdp.send("Runtime.addBinding", { name: DRIVE_BINDING });

    cdp.listeners.push((msg) => {
      if (msg.method === "Runtime.bindingCalled") serveInputRequests(cdp, msg);
      if (msg.method === "Runtime.exceptionThrown") {
        problems.push(`uncaught error: ${msg.params.exceptionDetails.exception?.description ?? "exception"}`);
      }
      if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
        const text = msg.params.args.map((/** @type {any} */ a) => a.value ?? a.description).join(" ");
        problems.push(`console error: ${text}`);
      }
      if (msg.method === "Network.requestWillBeSent") {
        const url = String(msg.params.request.url);
        if (/^https?:/.test(url) && !url.startsWith(`${origin}/`) && url !== origin) problems.push(`request outside the app: ${url}`);
      }
      if (msg.method === "Network.responseReceived") {
        const { status, url } = msg.params.response;
        if (status >= 400) problems.push(`HTTP ${status} for ${url}`);
      }
    });

    console.log(`Browser: ${browserPath}`);
    const driveSource = fs.readFileSync(path.join(ROOT, "tests", "browser", "drive.js"), "utf8");

    for (const run of RUNS) {
      problems = [];
      const url = origin + run.path;
      // Each run starts with no saved data and no service worker, as a first visit would.
      await cdp.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: run.motion ? "no-preference" : "reduce" }],
      });
      await cdp.send("Storage.clearDataForOrigin", { origin, storageTypes: "local_storage,service_workers,cache_storage" });
      await cdp.send("Page.navigate", { url: "about:blank" });
      await sleep(200);
      await cdp.send("Page.navigate", { url });
      await waitForLoad(cdp, url, Date.now() + TIMEOUT_MS);
      await sleep(300);

      /** @type {{ name: string, ok: boolean, detail?: string }[]} */
      const results = [];
      const steps = STEPS.slice();
      for (const step of steps) {
        try {
          if ("reload" in step) {
            await cdp.send("Page.reload", { ignoreCache: false });
            await sleep(300);
            await waitForLoad(cdp, url, Date.now() + TIMEOUT_MS);
            await sleep(200);
          } else if ("file" in step) {
            await chooseFile(cdp, step.file.selector, step.file.name, step.file.content, tmp);
          } else {
            await cdp.evaluate(driveSource);
            const source = fs.readFileSync(path.join(ROOT, step.script), "utf8");
            const out = await cdp.evaluate(source);
            results.push(...(/** @type {any[]} */ (out ?? [])));
          }
        } catch (err) {
          results.push({ name: `step ran to the end (${"script" in step ? step.script : Object.keys(step)[0]})`, ok: false, detail: err instanceof Error ? err.message : String(err) });
        }
      }

      if (run.offline) {
        // Shut the server down, reload, and check the app still runs from the cache.
        await cdp.evaluate(fs.readFileSync(path.join(ROOT, "tests", "browser", "offline-1.e2e.js"), "utf8")).then(
          (/** @type {any[]} */ out) => results.push(...out),
          (/** @type {Error} */ err) => results.push({ name: "service worker controls the page", ok: false, detail: err.message }),
        );
        server.closeAllConnections();
        await new Promise((r) => server.close(r));
        const down = await fetch(url).then(() => false, () => true);
        results.push({ name: "the local server is stopped", ok: down });
        problems = [];
        await cdp.send("Page.reload", { ignoreCache: false });
        await sleep(500);
        await waitForLoad(cdp, url, Date.now() + TIMEOUT_MS);
        await cdp.evaluate(driveSource);
        results.push(...(await cdp.evaluate(fs.readFileSync(path.join(ROOT, "tests", "browser", "offline-2.e2e.js"), "utf8"))));
      }

      console.log(`\n${run.name}`);
      for (const r of results) {
        console.log(`  ${r.ok ? "ok  " : "FAIL"} ${r.name}${r.detail ? ` (${r.detail})` : ""}`);
        if (r.ok) passed++;
        else failed++;
      }
      for (const p of [...new Set(problems)]) {
        console.log(`  FAIL ${p}`);
        failed++;
      }
    }
    cdp.close();
  } finally {
    const exited = new Promise((r) => browser.once("exit", r));
    browser.kill();
    if (server.listening) server.close();
    await Promise.race([exited, sleep(5000)]);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exitCode = failed ? 1 : 0;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
