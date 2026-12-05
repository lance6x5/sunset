/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Money as whole cents. "9.99" is typed, stored as 999, and only turned back
// into text for display, so totals never pick up floating-point drift.

/**
 * Reads a typed price: digits, then an optional point and one or two decimals
 * ("9", "9.5", "1234.56"). Returns whole cents, or null when it isn't a price.
 * @param {string} text
 * @returns {number | null}
 */
export function parseAmountToCents(text) {
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!m) return null;
  const whole = Number(m[1]);
  const frac = m[2] ? Number(m[2].padEnd(2, "0")) : 0;
  return whole * 100 + frac;
}

/**
 * Formats cents for display, for example 123456 with "$" gives "$1,234.56".
 * @param {number} cents @param {string} symbol
 */
export function formatCents(cents, symbol) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const major = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const minor = String(abs % 100).padStart(2, "0");
  const gap = symbol.length > 1 && /[A-Za-z]$/.test(symbol) ? " " : "";
  return `${sign}${symbol}${gap}${major}.${minor}`;
}

/** Plain decimal with no symbol or grouping, for CSV. @param {number} cents */
export function plainCents(cents) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}
