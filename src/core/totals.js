/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Totals across subscriptions. Every figure is whole cents, and each category
// total is a sum of the same per-subscription values as the grand total, so
// the categories always add up to the total exactly.

import { daysBetween } from "./dates.js";
import { YEAR_DAYS } from "./constants.js";
import { monthlyCents, yearlyCents } from "./cycle.js";

/** @typedef {import("./subscriptions.js").Subscription} Subscription */
/** @typedef {import("./constants.js").Category} Category */

/**
 * @typedef {object} CategoryTotal
 * @property {Category} category
 * @property {number} count
 * @property {number} monthlyCents
 * @property {number} yearlyCents
 */

/**
 * @typedef {object} Summary
 * @property {number} count
 * @property {number} monthlyCents
 * @property {number} yearlyCents
 * @property {CategoryTotal[]} byCategory largest monthly figure first
 */

/** @param {Subscription[]} subs @returns {Summary} */
export function summarise(subs) {
  /** @type {Map<Category, CategoryTotal>} */
  const perCategory = new Map();
  let monthly = 0;
  let yearly = 0;
  for (const s of subs) {
    const m = monthlyCents(s.amountCents, s.cycle);
    const y = yearlyCents(s.amountCents, s.cycle);
    monthly += m;
    yearly += y;
    const row = perCategory.get(s.category) ?? { category: s.category, count: 0, monthlyCents: 0, yearlyCents: 0 };
    row.count += 1;
    row.monthlyCents += m;
    row.yearlyCents += y;
    perCategory.set(s.category, row);
  }
  const byCategory = [...perCategory.values()].sort(
    (a, b) => b.monthlyCents - a.monthlyCents || a.category.localeCompare(b.category),
  );
  return { count: subs.length, monthlyCents: monthly, yearlyCents: yearly, byCategory };
}

/**
 * The symbol used for totals: the most common one among the subscriptions.
 * Totals add amounts as entered, so keep to one currency for an exact figure.
 * @param {Subscription[]} subs
 * @returns {string}
 */
export function totalSymbol(subs) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const s of subs) counts.set(s.symbol, (counts.get(s.symbol) ?? 0) + 1);
  let best = "$";
  let bestCount = 0;
  for (const [symbol, count] of counts) {
    if (count > bestCount) {
      best = symbol;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Whether the monthly total fell by at least 10% from the last saved value.
 * Done in whole numbers: (prev - next) * 10 >= prev.
 * @param {number | null} prev @param {number} next
 */
export function isBigDrop(prev, next) {
  return prev !== null && prev > 0 && (prev - next) * 10 >= prev;
}

/**
 * What a cancelled subscription has saved so far: its yearly cost, pro-rated
 * by the days since it was cancelled.
 * @param {number} yearlyCentsValue @param {string} cancelledOn @param {string} today
 */
export function savedSoFarCents(yearlyCentsValue, cancelledOn, today) {
  const days = Math.max(0, daysBetween(cancelledOn, today));
  return Math.round((yearlyCentsValue * days) / YEAR_DAYS);
}
