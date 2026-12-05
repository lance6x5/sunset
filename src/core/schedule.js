/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// What happens when: the timeline, the alerts, and the Found review.

import { REVIEW_AFTER_DAYS, TIMELINE_DAYS, TRIAL_FLAG_DAYS } from "./constants.js";
import { addDays, daysBetween } from "./dates.js";
import { renewalsBetween } from "./renewal.js";

/** @typedef {import("./subscriptions.js").Subscription} Subscription */

/**
 * @typedef {object} ScheduleItem
 * @property {string} date
 * @property {"renewal" | "trial"} kind
 * @property {string} subId
 * @property {string} name
 * @property {number} amountCents
 * @property {string} symbol
 * @property {string} colour
 * @property {number} daysAway
 * @property {boolean} flagged a free trial ending within TRIAL_FLAG_DAYS days
 */

/**
 * Renewals and trial endings from today to `days` days ahead, both inclusive,
 * soonest first. Cancelled subscriptions are left out.
 * @param {Subscription[]} subs @param {string} today @param {number} [days]
 * @returns {ScheduleItem[]}
 */
export function timelineItems(subs, today, days = TIMELINE_DAYS) {
  const end = addDays(today, days);
  /** @type {ScheduleItem[]} */
  const items = [];
  /** @param {Subscription} s @param {string} date @param {"renewal" | "trial"} kind */
  const add = (s, date, kind) => {
    const daysAway = daysBetween(today, date);
    items.push({
      date,
      kind,
      subId: s.id,
      name: s.name,
      amountCents: s.amountCents,
      symbol: s.symbol,
      colour: s.colour,
      daysAway,
      flagged: kind === "trial" && daysAway <= TRIAL_FLAG_DAYS,
    });
  };
  for (const s of subs) {
    if (s.status !== "active") continue;
    for (const date of renewalsBetween(s.anchor, s.cycle, today, end)) add(s, date, "renewal");
    if (s.trialEnd !== null && s.trialEnd >= today && s.trialEnd <= end) add(s, s.trialEnd, "trial");
  }
  items.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
  return items;
}

/**
 * Key that identifies one alert, so it is only announced once.
 * @param {ScheduleItem} item
 */
export function alertKey(item) {
  return `${item.subId}|${item.kind}|${item.date}`;
}

/**
 * Renewals and trial endings within the chosen number of days (the same
 * window as the timeline, just shorter).
 * @param {Subscription[]} subs @param {string} today @param {number} alertDays
 */
export function alertItems(subs, today, alertDays) {
  return timelineItems(subs, today, alertDays);
}

/**
 * Subscriptions not touched or reviewed for REVIEW_AFTER_DAYS or more, oldest first.
 * @param {Subscription[]} subs @param {string} today
 * @returns {Subscription[]}
 */
export function staleSubs(subs, today) {
  return subs
    .filter((s) => s.status === "active" && daysBetween(s.lastReviewed ?? s.createdOn, today) >= REVIEW_AFTER_DAYS)
    .sort((a, b) => (a.lastReviewed ?? a.createdOn).localeCompare(b.lastReviewed ?? b.createdOn));
}
