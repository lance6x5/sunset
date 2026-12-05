/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Calendar maths on ISO dates ("YYYY-MM-DD"). Dates are counted in whole UTC
// days, so daylight saving time and the computer's time zone never shift one.

/** @typedef {string} IsoDate */

const MIN_YEAR = 1900;
const MAX_YEAR = 2999;
const DAY_MS = 86_400_000;

/** @param {number} y */
export function isLeapYear(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/** @param {number} y @param {number} m month, 1 to 12 */
export function daysInMonth(y, m) {
  return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

/** True for a real calendar date written as YYYY-MM-DD between 1900 and 2999. @param {unknown} s @returns {s is IsoDate} */
export function isIsoDate(s) {
  if (typeof s !== "string") return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  return y >= MIN_YEAR && y <= MAX_YEAR && mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo);
}

/** @param {number} n @param {number} width */
function pad(n, width) {
  return String(n).padStart(width, "0");
}

/** @param {number} y @param {number} m month, 1 to 12 @param {number} d */
export function toIso(y, m, d) {
  return `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`;
}

/** @param {IsoDate} iso */
function partsOf(iso) {
  return { y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)), d: Number(iso.slice(8, 10)) };
}

/** Whole days since 1970-01-01. @param {IsoDate} iso */
export function dayNumber(iso) {
  const { y, m, d } = partsOf(iso);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** @param {number} n whole days since 1970-01-01 @returns {IsoDate} */
export function fromDayNumber(n) {
  const dt = new Date(n * DAY_MS);
  return toIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** @param {IsoDate} iso @param {number} n @returns {IsoDate} */
export function addDays(iso, n) {
  return fromDayNumber(dayNumber(iso) + n);
}

/** Days from `from` to `to`: positive when `to` is later. @param {IsoDate} from @param {IsoDate} to */
export function daysBetween(from, to) {
  return dayNumber(to) - dayNumber(from);
}

/**
 * Adds whole months to an anchor date. The anchor's own day is used every
 * time, so a monthly bill anchored on the 31st lands on Feb 28 (or 29), then
 * back on Mar 31. Where a month is too short it takes that month's last day.
 * @param {IsoDate} anchor @param {number} months
 * @returns {IsoDate}
 */
export function addMonths(anchor, months) {
  const { y, m, d } = partsOf(anchor);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = total - ny * 12 + 1;
  return toIso(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}

/** Months from the anchor's month to the given date's month (can be negative). @param {IsoDate} anchor @param {IsoDate} iso */
export function monthsBetween(anchor, iso) {
  const a = partsOf(anchor);
  const b = partsOf(iso);
  return (b.y * 12 + b.m) - (a.y * 12 + a.m);
}
