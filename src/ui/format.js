/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Dates and day counts as people read them.

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** @param {string} iso e.g. "2026-12-31" @returns {string} e.g. "Thu 31 Dec 2026" */
export function formatDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return DATE_FORMAT.format(Date.UTC(y, m - 1, d));
}

/**
 * "today", "tomorrow", "in 5 days" or "3 days ago".
 * @param {number} days
 */
export function daysPhrase(days) {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  if (days > 0) return `in ${days} days`;
  return `${-days} days ago`;
}

/** Today's date in the computer's own calendar, as YYYY-MM-DD. @param {Date} [now] */
export function todayIso(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
