/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// What the app keeps on the device: the subscriptions and the settings. The
// stored shape is versioned, and anything damaged is skipped rather than
// taking the whole list down with it.

import { ALERT_CHOICES, DEFAULT_ALERT_DAYS } from "./constants.js";
import { checkSubscription, isRecord } from "./subscriptions.js";

/** @typedef {import("./subscriptions.js").Subscription} Subscription */

/**
 * @typedef {object} Settings
 * @property {number} alertDays
 * @property {boolean} sound
 * @property {number | null} lastMonthlyCents the monthly total at the last save, for the celebration check
 * @property {string[]} notified alert keys already announced
 */

/** @typedef {{ subscriptions: Subscription[], settings: Settings }} AppState */

export const STORAGE_VERSION = 1;
const MAX_NOTIFIED = 300;

/** @returns {Settings} */
export function defaultSettings() {
  return { alertDays: DEFAULT_ALERT_DAYS, sound: false, lastMonthlyCents: null, notified: [] };
}

/** @returns {AppState} */
export function emptyState() {
  return { subscriptions: [], settings: defaultSettings() };
}

/** @param {unknown} raw @returns {Settings} */
function sanitiseSettings(raw) {
  const d = defaultSettings();
  if (!isRecord(raw)) return d;
  const alertDays = typeof raw.alertDays === "number" && ALERT_CHOICES.includes(raw.alertDays) ? raw.alertDays : d.alertDays;
  const sound = raw.sound === true;
  const lastMonthlyCents =
    typeof raw.lastMonthlyCents === "number" && Number.isInteger(raw.lastMonthlyCents) && raw.lastMonthlyCents >= 0
      ? raw.lastMonthlyCents
      : null;
  const notified = Array.isArray(raw.notified)
    ? /** @type {string[]} */ (raw.notified.filter((k) => typeof k === "string" && k.length <= 200)).slice(-MAX_NOTIFIED)
    : [];
  return { alertDays, sound, lastMonthlyCents, notified };
}

/**
 * Reads the stored text. Damaged subscriptions are counted in `skipped` and
 * left out; a file that isn't ours at all gives ok: false.
 * @param {string} text
 * @returns {{ ok: true, state: AppState, skipped: number } | { ok: false, reason: string }}
 */
export function parseStoredState(text) {
  /** @type {unknown} */
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: "The saved data isn't valid JSON." };
  }
  if (!isRecord(data) || data.version !== STORAGE_VERSION || !Array.isArray(data.subscriptions)) {
    return { ok: false, reason: "The saved data is from a version this app doesn't recognise." };
  }
  /** @type {Subscription[]} */
  const subscriptions = [];
  let skipped = 0;
  for (const raw of data.subscriptions) {
    const checked = checkSubscription(raw);
    if (checked.ok) subscriptions.push(checked.value);
    else skipped += 1;
  }
  return { ok: true, state: { subscriptions, settings: sanitiseSettings(data.settings) }, skipped };
}

/** @param {AppState} state */
export function serialiseState(state) {
  return JSON.stringify({ version: STORAGE_VERSION, subscriptions: state.subscriptions, settings: state.settings });
}
