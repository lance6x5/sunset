/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Renewal dates. A subscription stores one anchor date (a day it bills on).
// Every later renewal is worked out from that anchor, never from the previous
// renewal, so a monthly bill anchored on Jan 31 goes Feb 28, Mar 31, Apr 30,
// rather than drifting to the 28th for good.

import { addDays, addMonths, daysBetween, monthsBetween } from "./dates.js";

/** @typedef {import("./cycle.js").Cycle} Cycle */
/** @typedef {import("./dates.js").IsoDate} IsoDate */

/**
 * @param {Cycle} cycle
 * @returns {{ unit: "days", n: number } | { unit: "months", n: number }}
 */
export function stepOf(cycle) {
  switch (cycle.kind) {
    case "weekly": return { unit: "days", n: 7 };
    case "days": return { unit: "days", n: cycle.n };
    case "monthly": return { unit: "months", n: 1 };
    case "yearly": return { unit: "months", n: 12 };
  }
}

/**
 * The first renewal in the series that falls on or after `onOrAfter` (the
 * day itself counts). Returns the anchor when the series hasn't started yet.
 * @param {IsoDate} anchor @param {Cycle} cycle @param {IsoDate} onOrAfter
 * @returns {IsoDate}
 */
export function nextRenewal(anchor, cycle, onOrAfter) {
  const step = stepOf(cycle);
  if (step.unit === "days") {
    const diff = daysBetween(anchor, onOrAfter);
    if (diff <= 0) return anchor;
    return addDays(anchor, Math.ceil(diff / step.n) * step.n);
  }
  // Renewal k is anchor + k * step months. Start just before the target
  // month: every earlier renewal is then known to be before `onOrAfter`.
  let k = Math.max(0, Math.floor(monthsBetween(anchor, onOrAfter) / step.n) - 1);
  while (addMonths(anchor, k * step.n) < onOrAfter) k++;
  return addMonths(anchor, k * step.n);
}

/**
 * Every renewal from `from` to `to` inclusive.
 * @param {IsoDate} anchor @param {Cycle} cycle @param {IsoDate} from @param {IsoDate} to
 * @returns {IsoDate[]}
 */
export function renewalsBetween(anchor, cycle, from, to) {
  /** @type {IsoDate[]} */
  const out = [];
  let cur = nextRenewal(anchor, cycle, from);
  while (cur <= to && out.length < 1000) {
    out.push(cur);
    cur = nextRenewal(anchor, cycle, addDays(cur, 1));
  }
  return out;
}
