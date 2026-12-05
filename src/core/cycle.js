/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Billing cycles and their normalised monthly and yearly cost.
//
// How the estimate works: a monthly plan is 12 charges a year and a yearly
// plan is one. Weekly and every-N-day plans are counted in days: a weekly plan
// is 365.2425 / 7 charges a year, an every-N-day plan is 365.2425 / N. Monthly
// is yearly divided by 12. Results are rounded to whole cents, once per
// subscription, so the totals stay exact. They are estimates: real bills vary
// with tax, proration and price changes.

import { MAX_CYCLE_DAYS, YEAR_DAYS } from "./constants.js";

/** @typedef {{ kind: "weekly" } | { kind: "monthly" } | { kind: "yearly" } | { kind: "days", n: number }} Cycle */

/** @param {Cycle} cycle */
export function cycleLabel(cycle) {
  switch (cycle.kind) {
    case "weekly": return "Weekly";
    case "monthly": return "Monthly";
    case "yearly": return "Yearly";
    case "days": return `Every ${cycle.n} days`;
  }
}

/** @param {Cycle} cycle */
export function periodsPerYear(cycle) {
  switch (cycle.kind) {
    case "weekly": return YEAR_DAYS / 7;
    case "monthly": return 12;
    case "yearly": return 1;
    case "days": return YEAR_DAYS / cycle.n;
  }
}

/** @param {unknown} cycle @returns {cycle is Cycle} */
export function isValidCycle(cycle) {
  if (typeof cycle !== "object" || cycle === null) return false;
  const c = /** @type {{ kind?: unknown, n?: unknown }} */ (cycle);
  if (c.kind === "weekly" || c.kind === "monthly" || c.kind === "yearly") return true;
  return c.kind === "days" && Number.isInteger(c.n) && Number(c.n) >= 1 && Number(c.n) <= MAX_CYCLE_DAYS;
}

/**
 * Builds a cycle from form inputs. The number is only read for "days", and
 * is checked later, so a bad value becomes a friendly message.
 * @param {string} kind @param {string} everyText
 * @returns {Cycle | null}
 */
export function cycleFromInput(kind, everyText) {
  switch (kind) {
    case "weekly": return { kind: "weekly" };
    case "monthly": return { kind: "monthly" };
    case "yearly": return { kind: "yearly" };
    case "days": {
      const n = /^\d+$/.test(everyText.trim()) ? Number(everyText.trim()) : 0;
      return { kind: "days", n };
    }
    default: return null;
  }
}

/** Yearly cost in whole cents. @param {number} amountCents @param {Cycle} cycle */
export function yearlyCents(amountCents, cycle) {
  return Math.round(amountCents * periodsPerYear(cycle));
}

/** Monthly equivalent in whole cents (yearly / 12). @param {number} amountCents @param {Cycle} cycle */
export function monthlyCents(amountCents, cycle) {
  return Math.round((amountCents * periodsPerYear(cycle)) / 12);
}
