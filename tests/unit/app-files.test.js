/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// Checks on the project as a whole: versions agree, headers are in place,
// links are relative (so the app works under a sub-path), the offline cache
// lists the real files, and no forbidden names appear anywhere.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const HEADER = "Sunset · © 2026 Silverlight DevTech. All rights reserved.";

/** @param {string} rel */
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

/** Every file under a folder, as project-relative paths with forward slashes. @param {string} rel @returns {string[]} */
function walk(rel) {
  const out = [];
  const dir = path.join(ROOT, rel);
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const child = path.posix.join(rel.split(path.sep).join("/"), entry.name);
    if (entry.isDirectory()) out.push(...walk(child));
    else out.push(child);
  }
  return out;
}

/** The project's own text files: no .git, no caches. */
function projectFiles() {
  return walk("").filter((f) => !f.startsWith(".git/") && !/\.(png|jpg|webp|ico|woff2?)$/i.test(f));
}

test("the version is the same in package.json, sw.js and the newest changelog entry", () => {
  const pkg = JSON.parse(read("package.json"));
  const sw = /const VERSION = "([^"]+)";/.exec(read("sw.js"));
  const log = /^## (\S+) — \d{4}-\d{2}-\d{2}$/m.exec(read("CHANGELOG.md"));
  assert.ok(sw, "VERSION in sw.js");
  assert.ok(log, "a dated entry in CHANGELOG.md");
  assert.equal(sw[1], pkg.version);
  assert.equal(log[1], pkg.version);
});

test("the changelog starts with its title", () => {
  assert.match(read("CHANGELOG.md"), /^# Changelog\n\n## \d+\.\d+\.\d+ — \d{4}-\d{2}-\d{2}\n- /);
});

test("package.json has no dependencies and the required fields", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.name, "sunset");
  assert.equal(pkg.private, true);
  assert.equal(pkg.type, "module");
  assert.equal(pkg.license, "UNLICENSED");
  assert.equal(pkg.author, "Silverlight DevTech");
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
  for (const script of ["serve", "test", "typecheck"]) assert.ok(pkg.scripts[script], script);
});

test("every first-party source file begins with the copyright header", () => {
  const files = projectFiles().filter((f) =>
    /^(src|tests)\/.*\.(js|css)$/.test(f) || /^scripts\/.*\.(mjs|ps1|cmd)$/.test(f) || /^(sw\.js|start\.command)$/.test(f) ||
    f === "index.html" || f === "icons/icon.svg");
  assert.ok(files.length > 30, `found ${files.length} files`);
  const missing = [];
  for (const f of files) {
    const head = read(f).split(/\r?\n/).slice(0, 3).join("\n");
    const expected = f.endsWith(".html") || f.endsWith(".svg") ? `<!-- ${HEADER} -->` : f.endsWith(".ps1") ? `# ${HEADER}` : f.endsWith(".cmd") ? `rem ${HEADER}` : f === "start.command" ? `# ${HEADER}` : f.endsWith(".mjs") || f.endsWith(".js") || f.endsWith(".css") ? `/* ${HEADER} */` : "";
    if (!expected) continue;
    const sameLine = f.endsWith(".cmd") || f.endsWith(".command") || f.endsWith(".mjs") || f.endsWith(".js") || f.endsWith(".css") || f.endsWith(".ps1");
    const ok = sameLine ? head.includes(expected) : head.split("\n")[0] === expected || head.includes(expected);
    if (!ok) missing.push(f);
  }
  assert.deepEqual(missing, []);
});

test("URLs are relative, so the app works from any sub-path", () => {
  const index = read("index.html");
  assert.doesNotMatch(index, /(href|src)="\//, "index.html has a root-relative link");
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  for (const icon of manifest.icons) assert.doesNotMatch(icon.src, /^\//);
  assert.match(read("src/app/main.js"), /navigator\.serviceWorker\.register\("sw\.js"\)/);
  for (const f of walk("src")) {
    assert.doesNotMatch(read(f), /\b(href|src|start_url|scope|register|fetch)\b\s*[(:=]?\s*["'`]\/(?![/*])[A-Za-z]/, `${f} has a root-relative URL`);
  }
});

test("the offline cache lists exactly the app's files that exist", () => {
  const sw = read("sw.js");
  const block = /\/\/ PRECACHE-START[^\n]*\n([\s\S]*?)\/\/ PRECACHE-END/.exec(sw);
  assert.ok(block, "PRECACHE markers");
  const listed = [...block[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const p of listed) {
    if (p === "./") continue;
    assert.ok(fs.existsSync(path.join(ROOT, p)), `${p} is listed but missing`);
  }
  const required = [
    "index.html", "manifest.webmanifest", "icons/icon.svg",
    ...walk("src").filter((f) => /\.(js|css)$/.test(f)),
  ];
  const notListed = required.filter((f) => !listed.includes(f));
  assert.deepEqual(notListed, []);
});

test("the Pages line in the README uses the lowercase repo name", () => {
  assert.match(read("README.md"), /^Use it online: https:\/\/lance6x5\.github\.io\/sunset\/$/m);
});

test(".nojekyll exists and is empty", () => {
  assert.equal(fs.statSync(path.join(ROOT, ".nojekyll")).size, 0);
});

test("the app never mentions a forbidden name (the names are built here so this file doesn't contain them)", () => {
  const forbidden = [
    new RegExp(`R${"²"}|r${"²"}`),
    new RegExp(`\\bR${2}\\b`),
    new RegExp(`R-${"squared"}`, "i"),
    new RegExp(`${["ra", "jat"].join("")}|${["ra", "jan"].join("")}`, "i"),
    new RegExp(`${"cl"}${"aude"}|${"anthr"}${"opic"}`, "i"),
    new RegExp(`AI${" model"}`, "i"),
    new RegExp(`co-${"authored"}`, "i"),
  ];
  const self = "tests/unit/app-files.test.js";
  const hits = [];
  for (const f of projectFiles()) {
    if (f === self) continue;
    const text = read(f);
    for (const re of forbidden) {
      if (re.test(text)) hits.push(`${f}: ${re}`);
    }
  }
  assert.deepEqual(hits, []);
});

test("the service worker lists its own version in the cache name", () => {
  assert.match(read("sw.js"), /const CACHE = `sunset-shell-\$\{VERSION\}`;/);
});
