/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// App shell: loads saved data, routes between screens and runs the actions
// (save, sunset, review, restore, import, export, alerts). The rules live in
// src/core, and the screens in src/ui.

import { MAX_SUBSCRIPTIONS } from "../core/constants.js";
import { formatCents } from "../core/money.js";
import { alertItems, alertKey, staleSubs } from "../core/schedule.js";
import { isBigDrop, summarise, totalSymbol } from "../core/totals.js";
import { exportJson, parseImport, toCsv } from "../core/transfer.js";
import { emptyState, parseStoredState, serialiseState } from "../core/state.js";
import { announce, clear, h } from "../ui/dom.js";
import { formatDate, todayIso } from "../ui/format.js";
import { burst, chime, reducedMotion } from "../ui/motion.js";
import { activeSubs, dataView, formView, foundView, historyView, overviewView, subscriptionsView } from "../ui/views.js";
import { BACKUP_KEY, DATA_KEY, readText, THEME_KEY, writeText } from "./storage.js";

/** @typedef {import("../core/state.js").AppState} AppState */
/** @typedef {import("../core/subscriptions.js").Subscription} Subscription */
/** @typedef {import("../ui/views.js").Ctx} Ctx */
/** @typedef {import("../ui/views.js").Actions} Actions */

/** How long the sunset animation runs before the subscription is cancelled. Matches styles.css. */
const SUNSET_MS = 800;
const CHECK_EVERY_MS = 15 * 60 * 1000;
const THEMES = /** @type {const} */ (["system", "light", "dark"]);
const THEME_LABEL = /** @type {Record<string, string>} */ ({ system: "Match device", light: "Light", dark: "Dark" });
const TITLES = /** @type {Record<string, string>} */ ({
  overview: "Overview", subs: "Subscriptions", found: "Found", history: "History", data: "Your data", edit: "Edit",
});

/** @type {AppState} */
let state = emptyState();
let today = todayIso();
/** @type {{ ok: boolean, lines: string[] } | null} */
let lastImport = null;
let notifyStatus = "";

const app = () => document.getElementById("view");

const ROUTES = new Set(["overview", "subs", "found", "history", "data"]);

/** Routes look like #/subs, #/edit/new or #/edit/<id>. @returns {{ name: string, id: string }} */
function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [name = "", id = ""] = raw.split("/");
  if (name === "edit") return { name, id: id || "new" };
  return { name: ROUTES.has(name) ? name : "overview", id: "" };
}

/** @param {string} text */
function showNotice(text) {
  const box = document.getElementById("notice");
  const message = document.getElementById("notice-text");
  if (!box || !message) return;
  message.textContent = text;
  box.hidden = false;
  announce(text);
}

function persist() {
  if (!writeText(DATA_KEY, serialiseState(state))) {
    showNotice("Sunset couldn't save to this browser, so the last change may be lost. Export your data from Your data to keep a copy.");
  }
}

/**
 * Applies a change, then saves. Returns true when the monthly total fell by
 * at least 10% from the last saved value (the moment to celebrate).
 * @param {() => void} change
 */
function commit(change) {
  change();
  const monthly = summarise(state.subscriptions.filter((s) => s.status === "active")).monthlyCents;
  const prev = state.settings.lastMonthlyCents;
  state.settings.lastMonthlyCents = monthly;
  persist();
  return isBigDrop(prev, monthly);
}

/** @param {HTMLElement | null} [layerOverride] */
function celebrate(layerOverride = null) {
  const layer = layerOverride ?? document.getElementById("burst");
  if (layer) burst(layer);
  if (state.settings.sound) chime();
}

/** @param {() => void} fn */
function withTransition(fn) {
  if (typeof document.startViewTransition === "function" && !reducedMotion()) {
    document.startViewTransition(fn);
  } else {
    fn();
  }
}

/** @param {boolean} [focusHeading] move focus to the new screen's heading (after a navigation) */
function render(focusHeading = false) {
  today = todayIso();
  const route = parseRoute();
  /** @type {Actions} */
  const actions = {
    go: (r) => {
      location.hash = r;
    },
    save,
    sunset,
    reviewed,
    restore,
    changeSettings,
    setTheme: (t) => applyTheme(t),
    download,
    importFile,
    enableAlerts,
  };
  const ctx = /** @type {Ctx} */ ({
    state,
    today,
    theme: readText(THEME_KEY) ?? "system",
    notifyStatus,
    lastImport,
    newId,
    actions,
  });

  let el;
  if (route.name === "edit") {
    const existing = route.id === "new" ? null : state.subscriptions.find((s) => s.id === route.id) ?? null;
    el = route.id !== "new" && !existing
      ? notFound()
      : formView(ctx, existing);
  } else if (route.name === "subs") {
    el = subscriptionsView(ctx);
  } else if (route.name === "found") {
    el = foundView(ctx);
  } else if (route.name === "history") {
    el = historyView(ctx);
  } else if (route.name === "data") {
    el = dataView(ctx);
  } else {
    el = overviewView(ctx);
  }

  for (const link of document.querySelectorAll("[data-nav]")) {
    if (!(link instanceof HTMLElement)) continue;
    if (link.dataset.nav === route.name) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const screen = el;
  withTransition(() => {
    const target = app();
    if (!target) return;
    clear(target);
    target.append(screen);
    target.setAttribute("aria-busy", "false");
    if (focusHeading) document.getElementById("page-title")?.focus({ preventScroll: true });
  });
  document.title = `${TITLES[route.name] ?? "Sunset"} · Sunset`;
}

function notFound() {
  return h("div", { class: "page" },
    h("section", { class: "card empty" },
      h("h1", { text: "That subscription isn't here any more", attrs: { id: "page-title", tabindex: "-1" } }),
      h("p", { class: "muted", text: "It may have been removed or imported over. Pick it again from the list." }),
      h("a", { class: "btn", text: "Back to subscriptions", attrs: { href: "#/subs" } }),
    ),
  );
}

function newId() {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID().slice(0, 12)
    : `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** @param {Subscription} sub */
function save(sub) {
  const existingIndex = state.subscriptions.findIndex((s) => s.id === sub.id);
  if (existingIndex < 0 && state.subscriptions.length >= MAX_SUBSCRIPTIONS) {
    showNotice(`Sunset keeps up to ${MAX_SUBSCRIPTIONS} subscriptions. Sunset one before adding another.`);
    return;
  }
  const celebrateNow = commit(() => {
    if (existingIndex >= 0) state.subscriptions[existingIndex] = sub;
    else state.subscriptions.push(sub);
  });
  announce(`Saved ${sub.name}.`);
  if (celebrateNow) celebrate();
  // Moving to the list re-renders the screen (see the hashchange listener).
  location.hash = "#/subs";
}

/**
 * The sunset: a short animation, then the subscription stops counting and
 * moves to History.
 * @param {string} id
 * @param {HTMLElement | null} card
 */
function sunset(id, card) {
  const sub = state.subscriptions.find((s) => s.id === id);
  if (!sub || sub.status !== "active") return;
  card?.classList.add("sunsetting");
  const finish = () => {
    today = todayIso();
    const drop = commit(() => {
      sub.status = "cancelled";
      sub.cancelledOn = today;
    });
    const monthly = summarise(state.subscriptions.filter((s) => s.status === "active")).monthlyCents;
    announce(`${sub.name} sunset. Monthly total now ${formatCents(monthly, totalSymbol(state.subscriptions))}.`);
    if (drop) celebrate();
    render();
  };
  if (reducedMotion()) finish();
  else setTimeout(finish, SUNSET_MS);
}

/** @param {string} id */
function reviewed(id) {
  const sub = state.subscriptions.find((s) => s.id === id);
  if (!sub) return;
  const before = staleSubs(state.subscriptions, today).length;
  commit(() => {
    sub.lastReviewed = today;
  });
  const after = staleSubs(state.subscriptions, today).length;
  announce(`${sub.name} reviewed.`);
  if (before > 0 && after === 0) celebrate();
  render();
}

/** @param {string} id */
function restore(id) {
  const sub = state.subscriptions.find((s) => s.id === id);
  if (!sub) return;
  commit(() => {
    sub.status = "active";
    sub.cancelledOn = null;
    sub.lastReviewed = today;
  });
  announce(`${sub.name} is back on your list.`);
  render();
}

/** @param {Partial<AppState["settings"]>} patch */
function changeSettings(patch) {
  Object.assign(state.settings, patch);
  persist();
  if (patch.alertDays !== undefined) checkAlerts();
}

/** @param {string} theme */
function applyTheme(theme) {
  const value = THEMES.find((t) => t === theme) ?? "system";
  if (value === "system") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", value);
  writeText(THEME_KEY, value);
  const button = document.getElementById("theme-toggle");
  if (button) {
    button.textContent = `Theme: ${THEME_LABEL[value]}`;
    button.setAttribute("aria-label", `Theme: ${THEME_LABEL[value]}. Change theme`);
  }
  const select = document.getElementById("set-theme");
  if (select instanceof HTMLSelectElement) select.value = value;
}

function cycleTheme() {
  const current = readText(THEME_KEY) ?? "system";
  const index = THEMES.findIndex((t) => t === current);
  applyTheme(THEMES[(index + 1) % THEMES.length]);
}

/** @param {"json" | "csv"} kind */
function download(kind) {
  const text = kind === "json" ? exportJson(state.subscriptions, today) : toCsv(state.subscriptions, today);
  const blob = new Blob([text], { type: kind === "json" ? "application/json" : "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = h("a", { attrs: { href: url, download: `sunset-${today}.${kind}` } });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announce(kind === "json" ? "JSON export ready." : "CSV export ready.");
}

/** @param {File} file */
async function importFile(file) {
  let text;
  try {
    text = await file.text();
  } catch {
    lastImport = { ok: false, lines: ["That file couldn't be read. Nothing was changed."] };
    render();
    return;
  }
  const result = parseImport(text);
  if (!result.ok) {
    lastImport = { ok: false, lines: [...result.errors, "Nothing was changed."] };
    announce("Import failed. Nothing was changed.");
    render();
    return;
  }
  let added = 0;
  let updated = 0;
  let full = 0;
  const celebrateNow = commit(() => {
    for (const incoming of result.subscriptions) {
      const index = state.subscriptions.findIndex((s) => s.id === incoming.id);
      if (index >= 0) {
        state.subscriptions[index] = incoming;
        updated += 1;
      } else if (state.subscriptions.length < MAX_SUBSCRIPTIONS) {
        state.subscriptions.push(incoming);
        added += 1;
      } else {
        full += 1;
      }
    }
  });
  const lines = [`Imported ${added} new and updated ${updated}.`];
  if (full) lines.push(`${full} more didn't fit: Sunset keeps up to ${MAX_SUBSCRIPTIONS}.`);
  lastImport = { ok: true, lines };
  announce(lines[0]);
  if (celebrateNow) celebrate();
  render();
}

async function enableAlerts() {
  if (!("Notification" in window)) {
    setNotifyStatus("This browser can't show notifications. Banners still appear on the Overview.");
    return;
  }
  if (Notification.permission === "denied") {
    setNotifyStatus("Notifications are blocked for this site. Banners still appear on the Overview.");
    return;
  }
  const answer = await Notification.requestPermission();
  setNotifyStatus(answer === "granted"
    ? "Notifications are on. You'll be told when Sunset is open."
    : "Notifications stay off. Banners still appear on the Overview.");
  checkAlerts();
}

/** @param {string} text */
function setNotifyStatus(text) {
  notifyStatus = text;
  const el = document.getElementById("notify-status");
  if (el) el.textContent = text;
}

function notifyStatusNow() {
  if (!("Notification" in window)) return "This browser can't show notifications. Banners still appear on the Overview.";
  if (Notification.permission === "granted") return "Notifications are on. You'll be told when Sunset is open.";
  if (Notification.permission === "denied") return "Notifications are blocked for this site. Banners still appear on the Overview.";
  return "Notifications are off.";
}

/**
 * While the app is open, announce each alert once: as a notification when
 * allowed, and always in the Overview banners.
 */
function checkAlerts() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  today = todayIso();
  const active = activeSubs(state.subscriptions, today);
  const items = alertItems(active, today, state.settings.alertDays);
  let changed = false;
  for (const item of items) {
    const key = alertKey(item);
    if (state.settings.notified.includes(key)) continue;
    const body = item.kind === "trial"
      ? `Free trial ends ${formatDate(item.date)}.`
      : `Renews ${formatDate(item.date)} for ${formatCents(item.amountCents, item.symbol)}.`;
    new Notification(`${item.name}`, { body, tag: key });
    state.settings.notified.push(key);
    changed = true;
  }
  if (changed) persist();
}

/** The clock sets the ambient sky: dawn, day, dusk or night. */
function setTimeOfDay() {
  const hour = new Date().getHours();
  const part = hour >= 5 && hour < 8 ? "dawn" : hour >= 8 && hour < 17 ? "day" : hour >= 17 && hour < 20 ? "dusk" : "night";
  document.documentElement.setAttribute("data-tod", part);
}

function loadData() {
  const text = readText(DATA_KEY);
  if (text === null) {
    state = emptyState();
  } else {
    const parsed = parseStoredState(text);
    if (parsed.ok) {
      state = parsed.state;
      if (parsed.skipped > 0) {
        showNotice(`${parsed.skipped} saved subscription${parsed.skipped === 1 ? "" : "s"} couldn't be read and ${parsed.skipped === 1 ? "was" : "were"} left out.`);
      }
    } else {
      writeText(BACKUP_KEY, text);
      state = emptyState();
      showNotice("Your saved data couldn't be read, so Sunset started with an empty list. A copy is kept in this browser under sunset.data.backup.");
    }
  }
  if (state.settings.lastMonthlyCents === null) {
    state.settings.lastMonthlyCents = summarise(state.subscriptions.filter((s) => s.status === "active")).monthlyCents;
    persist();
  }
}

function registerWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {
      // Offline support is a bonus: the app works without it.
    });
  });
}

function boot() {
  document.getElementById("boot-error")?.remove();
  setTimeOfDay();
  applyTheme(readText(THEME_KEY) ?? "system");
  document.getElementById("theme-toggle")?.addEventListener("click", cycleTheme);
  document.getElementById("notice-dismiss")?.addEventListener("click", () => {
    const box = document.getElementById("notice");
    if (box) box.hidden = true;
  });
  loadData();
  notifyStatus = notifyStatusNow();
  window.addEventListener("hashchange", () => render(true));
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkAlerts();
  });
  setInterval(checkAlerts, CHECK_EVERY_MS);
  render();
  checkAlerts();
  registerWorker();
}

boot();
