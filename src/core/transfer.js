/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Import and export: JSON (validated on the way in) and CSV (for spreadsheets).

import { FORMAT_ID, FORMAT_VERSION, MAX_IMPORT_CHARS, MAX_SUBSCRIPTIONS } from "./constants.js";
import { plainCents } from "./money.js";
import { checkSubscription, isRecord } from "./subscriptions.js";
import { monthlyCents, yearlyCents, cycleLabel } from "./cycle.js";
import { nextRenewal } from "./renewal.js";

/** @typedef {import("./subscriptions.js").Subscription} Subscription */

/**
 * @param {Subscription[]} subs @param {string} today
 * @returns {string} a JSON document with the app name and format version
 */
export function exportJson(subs, today) {
  return `${JSON.stringify({ app: FORMAT_ID, format: FORMAT_VERSION, exportedOn: today, subscriptions: subs }, null, 2)}\n`;
}

/**
 * Reads an export file. Every subscription is checked; if any fail, nothing
 * is imported and the messages say which entries are wrong.
 * @param {string} text
 * @returns {{ ok: true, subscriptions: Subscription[] } | { ok: false, errors: string[] }}
 */
export function parseImport(text) {
  if (text.length > MAX_IMPORT_CHARS) return { ok: false, errors: ["That file is larger than 2 MB, so it isn't a Sunset export."] };
  /** @type {unknown} */
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["That file isn't valid JSON. Use a file exported from Sunset."] };
  }
  if (!isRecord(data) || data.app !== FORMAT_ID) return { ok: false, errors: ["This file isn't a Sunset export."] };
  if (data.format !== FORMAT_VERSION) {
    return { ok: false, errors: [`This export uses format ${String(data.format)}, and this version of Sunset reads format ${FORMAT_VERSION}.`] };
  }
  if (!Array.isArray(data.subscriptions)) return { ok: false, errors: ["The export has no list of subscriptions."] };
  if (data.subscriptions.length > MAX_SUBSCRIPTIONS) {
    return { ok: false, errors: [`An export can hold at most ${MAX_SUBSCRIPTIONS} subscriptions.`] };
  }

  /** @type {string[]} */
  const errors = [];
  /** @type {Subscription[]} */
  const subs = [];
  /** @type {Set<string>} */
  const seen = new Set();
  data.subscriptions.forEach((raw, i) => {
    const checked = checkSubscription(raw);
    if (!checked.ok) {
      errors.push(`Subscription ${i + 1}: ${checked.errors.join(" ")}`);
    } else if (seen.has(checked.value.id)) {
      errors.push(`Subscription ${i + 1}: the id ${checked.value.id} appears more than once.`);
    } else {
      seen.add(checked.value.id);
      subs.push(checked.value);
    }
  });
  if (errors.length) return { ok: false, errors: errors.slice(0, 10) };
  return { ok: true, subscriptions: subs };
}

/**
 * One CSV cell. Text starting with a formula character gets a leading quote,
 * so a spreadsheet never runs it as a formula.
 * @param {string | number | null} value
 */
export function csvCell(value) {
  if (value === null) return "";
  let s = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * @param {Subscription[]} subs @param {string} today
 * @returns {string} CSV with a header row, one subscription per line
 */
export function toCsv(subs, today) {
  const header = [
    "Name", "Category", "Price", "Currency", "Billing", "Monthly (estimate)", "Yearly (estimate)",
    "Next renewal", "Free trial ends", "Cancel page", "Notes", "Status", "Cancelled on",
  ];
  const rows = subs.map((s) => [
    s.name,
    s.category,
    plainCents(s.amountCents),
    s.symbol,
    cycleLabel(s.cycle),
    plainCents(monthlyCents(s.amountCents, s.cycle)),
    plainCents(yearlyCents(s.amountCents, s.cycle)),
    s.status === "active" ? nextRenewal(s.anchor, s.cycle, today) : "",
    s.trialEnd,
    s.cancelUrl,
    s.notes,
    s.status,
    s.cancelledOn,
  ]);
  return [header, ...rows].map((r) => r.map((c) => csvCell(c)).join(",")).join("\r\n") + "\r\n";
}
