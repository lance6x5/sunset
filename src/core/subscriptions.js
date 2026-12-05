/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The subscription record: validation (for the form and for imports) and the
// figures derived from one record.

import { CATEGORIES, MAX_CYCLE_DAYS } from "./constants.js";
import { daysBetween, isIsoDate } from "./dates.js";
import { isValidCycle, monthlyCents, yearlyCents } from "./cycle.js";
import { nextRenewal } from "./renewal.js";
import { trialInfo } from "./trial.js";

/** @typedef {import("./cycle.js").Cycle} Cycle */
/** @typedef {import("./constants.js").Category} Category */
/** @typedef {import("./trial.js").TrialInfo} TrialInfo */

/**
 * @typedef {object} Subscription
 * @property {string} id
 * @property {string} name
 * @property {number} amountCents whole cents, above zero
 * @property {string} symbol currency symbol shown before the amount
 * @property {Cycle} cycle
 * @property {string} anchor a day it bills on; later renewals follow from it
 * @property {Category} category
 * @property {string | null} trialEnd last day of a free trial, if any
 * @property {string} cancelUrl a web address kept as text; never opened by the app
 * @property {string} notes
 * @property {string} colour
 * @property {"active" | "cancelled"} status
 * @property {string} createdOn
 * @property {string | null} lastReviewed the last day the user touched or reviewed it
 * @property {string | null} cancelledOn
 */

/** @typedef {{ field: string, message: string }} FieldError */

/** @param {unknown} v @returns {v is Record<string, unknown>} */
export function isRecord(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Checks a record from the form or from an import file, and returns a clean
 * copy with only the known fields.
 * @param {unknown} raw
 * @returns {{ ok: true, value: Subscription } | { ok: false, errors: string[] }}
 */
export function checkSubscription(raw) {
  if (!isRecord(raw)) return { ok: false, errors: ["This isn't a subscription."] };
  /** @type {string[]} */
  const errors = [];
  const r = raw;

  const id = typeof r.id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(r.id) ? r.id : null;
  if (!id) errors.push("The id must be 1 to 64 letters, numbers, dashes or underscores.");

  const name = typeof r.name === "string" ? r.name.trim() : "";
  if (name.length < 1 || name.length > 60) errors.push("Name: enter 1 to 60 characters.");

  const amount = r.amountCents;
  const amountOk = typeof amount === "number" && Number.isInteger(amount) && amount > 0 && amount <= 10_000_000_000;
  if (!amountOk) errors.push("Amount: enter a price above zero, such as 9.99.");

  const symbol = typeof r.symbol === "string" ? r.symbol.trim() : "";
  if (symbol.length < 1 || symbol.length > 4) errors.push("Currency symbol: enter 1 to 4 characters, such as $ or €.");

  if (!isValidCycle(r.cycle)) errors.push(`Billing cycle: choose weekly, monthly, yearly, or every 1 to ${MAX_CYCLE_DAYS} days.`);

  if (!isIsoDate(r.anchor)) errors.push("Renewal date: pick a valid date.");

  const category = CATEGORIES.find((c) => c === r.category);
  if (!category) errors.push("Category: choose one of the listed categories.");

  const trialEnd = r.trialEnd === null || r.trialEnd === undefined || r.trialEnd === "" ? null : r.trialEnd;
  if (trialEnd !== null && !isIsoDate(trialEnd)) errors.push("Free trial end: pick a valid date, or leave it empty.");

  const cancelUrl = typeof r.cancelUrl === "string" ? r.cancelUrl.trim() : "";
  if (cancelUrl.length > 300 || (cancelUrl !== "" && !/^https?:\/\/\S+$/i.test(cancelUrl))) {
    errors.push("Cancel page: use a web address that starts with https://, or leave it empty.");
  }

  const notes = typeof r.notes === "string" ? r.notes.trim() : "";
  if (notes.length > 500) errors.push("Notes: keep them under 500 characters.");

  const colour = typeof r.colour === "string" && /^#[0-9A-Fa-f]{6}$/.test(r.colour) ? r.colour : null;
  if (!colour) errors.push("Colour: choose one of the swatches.");

  const status = r.status === "cancelled" ? "cancelled" : r.status === "active" ? "active" : null;
  if (!status) errors.push("Status: must be active or cancelled.");

  const createdOn = isIsoDate(r.createdOn) ? r.createdOn : null;
  if (!createdOn) errors.push("Created date is missing or invalid.");

  const lastReviewed = r.lastReviewed === null || r.lastReviewed === undefined ? null : r.lastReviewed;
  if (lastReviewed !== null && !isIsoDate(lastReviewed)) errors.push("Last reviewed date is invalid.");

  const cancelledOn = r.cancelledOn === null || r.cancelledOn === undefined ? null : r.cancelledOn;
  if (status === "cancelled" && !isIsoDate(cancelledOn)) errors.push("Cancelled date is missing or invalid.");
  if (status === "active" && cancelledOn !== null) errors.push("An active subscription can't have a cancelled date.");

  if (errors.length || !id || !category || !status || !createdOn || !colour || !isValidCycle(r.cycle) || !isIsoDate(r.anchor)) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      id,
      name,
      amountCents: Number(amount),
      symbol,
      cycle: /** @type {Cycle} */ (r.cycle),
      anchor: r.anchor,
      category,
      trialEnd: trialEnd === null ? null : /** @type {string} */ (trialEnd),
      cancelUrl,
      notes,
      colour,
      status,
      createdOn,
      lastReviewed: lastReviewed === null ? null : /** @type {string} */ (lastReviewed),
      cancelledOn: cancelledOn === null ? null : /** @type {string} */ (cancelledOn),
    },
  };
}

/**
 * The figures for one subscription on a given day.
 * @param {Subscription} sub @param {string} today
 * @returns {{ monthlyCents: number, yearlyCents: number, nextRenewal: string, daysToRenewal: number, trial: TrialInfo }}
 */
export function describeSubscription(sub, today) {
  const next = nextRenewal(sub.anchor, sub.cycle, today);
  return {
    monthlyCents: monthlyCents(sub.amountCents, sub.cycle),
    yearlyCents: yearlyCents(sub.amountCents, sub.cycle),
    nextRenewal: next,
    daysToRenewal: daysBetween(today, next),
    trial: trialInfo(sub.trialEnd, today),
  };
}
