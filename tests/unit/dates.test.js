/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, addMonths, daysBetween, daysInMonth, isIsoDate, isLeapYear, monthsBetween } from "../../src/core/dates.js";
import { nextRenewal, renewalsBetween } from "../../src/core/renewal.js";

const monthly = { kind: "monthly" };
const yearly = { kind: "yearly" };
const weekly = { kind: "weekly" };
const every = (n) => ({ kind: "days", n });

test("leap years follow the Gregorian rule", () => {
  for (const y of [2000, 2004, 2024, 2028, 2400]) assert.equal(isLeapYear(y), true, String(y));
  for (const y of [1900, 2001, 2026, 2100]) assert.equal(isLeapYear(y), false, String(y));
  assert.equal(daysInMonth(2028, 2), 29);
  assert.equal(daysInMonth(2027, 2), 28);
  assert.equal(daysInMonth(2026, 12), 31);
});

test("isIsoDate accepts only real calendar dates", () => {
  assert.equal(isIsoDate("2028-02-29"), true);
  assert.equal(isIsoDate("2027-02-29"), false);
  assert.equal(isIsoDate("2026-04-31"), false);
  assert.equal(isIsoDate("2026-13-01"), false);
  assert.equal(isIsoDate("2026-1-01"), false);
  assert.equal(isIsoDate("1899-01-01"), false);
  assert.equal(isIsoDate(20261201), false);
  assert.equal(isIsoDate(null), false);
});

test("addDays and daysBetween cross month, year and leap-day boundaries", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2027-02-28", 1), "2027-03-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(daysBetween("2026-12-04", "2026-12-04"), 0);
  assert.equal(daysBetween("2026-02-28", "2026-03-01"), 1);
  assert.equal(daysBetween("2028-01-01", "2029-01-01"), 366);
  assert.equal(daysBetween("2027-01-01", "2028-01-01"), 365);
});

test("addMonths keeps the anchor day and clamps to short months", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2028-01-31", 1), "2028-02-29");
  assert.equal(addMonths("2026-01-31", 2), "2026-03-31");
  assert.equal(addMonths("2026-01-31", 3), "2026-04-30");
  assert.equal(addMonths("2026-11-15", 3), "2027-02-15");
  assert.equal(addMonths("2026-03-10", -3), "2025-12-10");
  assert.equal(monthsBetween("2026-01-31", "2027-02-01"), 13);
});

test("monthly renewals from Jan 31 go Feb 28, Mar 31, Apr 30 (anchor restored)", () => {
  const anchor = "2026-01-31";
  assert.equal(nextRenewal(anchor, monthly, "2026-02-01"), "2026-02-28");
  assert.equal(nextRenewal(anchor, monthly, "2026-02-28"), "2026-02-28");
  assert.equal(nextRenewal(anchor, monthly, "2026-03-01"), "2026-03-31");
  assert.equal(nextRenewal(anchor, monthly, "2026-04-01"), "2026-04-30");
  assert.equal(nextRenewal(anchor, monthly, "2026-05-01"), "2026-05-31");
});

test("monthly renewals across a leap February", () => {
  assert.equal(nextRenewal("2028-01-31", monthly, "2028-02-15"), "2028-02-29");
  assert.equal(nextRenewal("2028-01-31", monthly, "2028-03-01"), "2028-03-31");
  assert.deepEqual(renewalsBetween("2028-01-30", monthly, "2028-01-01", "2028-03-31"), [
    "2028-01-30", "2028-02-29", "2028-03-30",
  ]);
});

test("a yearly renewal on Feb 29 lands on Feb 28 in common years and Feb 29 in leap years", () => {
  const anchor = "2024-02-29";
  assert.equal(nextRenewal(anchor, yearly, "2025-01-01"), "2025-02-28");
  assert.equal(nextRenewal(anchor, yearly, "2026-03-01"), "2027-02-28");
  assert.equal(nextRenewal(anchor, yearly, "2027-03-01"), "2028-02-29");
  assert.equal(nextRenewal(anchor, yearly, "2028-02-29"), "2028-02-29");
});

test("the anchor itself counts, and a future anchor is its own first renewal", () => {
  assert.equal(nextRenewal("2026-12-10", monthly, "2026-12-04"), "2026-12-10");
  assert.equal(nextRenewal("2026-12-10", weekly, "2026-12-04"), "2026-12-10");
  assert.equal(nextRenewal("2026-12-01", monthly, "2026-12-01"), "2026-12-01");
});

test("weekly and every-N-day renewals step by exact days", () => {
  assert.equal(nextRenewal("2026-12-01", weekly, "2026-12-02"), "2026-12-08");
  assert.equal(nextRenewal("2026-12-01", weekly, "2026-12-08"), "2026-12-08");
  assert.equal(nextRenewal("2026-12-01", every(10), "2026-12-11"), "2026-12-11");
  assert.equal(nextRenewal("2026-12-01", every(10), "2026-12-12"), "2026-12-21");
  assert.equal(nextRenewal("2026-12-01", every(1), "2026-12-20"), "2026-12-20");
  // Every 400 days crosses a year boundary and still lands on an exact count of days.
  assert.equal(nextRenewal("2026-01-01", every(400), "2026-01-02"), "2027-02-05");
});

test("every-N-day series survive a year boundary", () => {
  assert.deepEqual(renewalsBetween("2026-12-20", every(7), "2026-12-25", "2027-01-10"), [
    "2026-12-27", "2027-01-03", "2027-01-10",
  ]);
});

test("renewalsBetween is inclusive at both ends and counts a 60-day window", () => {
  assert.deepEqual(renewalsBetween("2026-01-15", monthly, "2026-12-04", "2027-02-02"), ["2026-12-15", "2027-01-15"]);
  assert.deepEqual(renewalsBetween("2026-12-04", monthly, "2026-12-04", "2026-12-14"), ["2026-12-04"]);
  assert.deepEqual(renewalsBetween("2026-12-20", monthly, "2026-12-04", "2026-12-14"), []);
  assert.deepEqual(renewalsBetween("2026-12-15", monthly, "2026-12-15", "2026-12-15"), ["2026-12-15"]);
  // Daily plans count every day in the window, both ends included.
  const daily = renewalsBetween("2026-01-01", every(1), "2026-12-04", "2027-02-02");
  assert.equal(daily.length, daysBetween("2026-12-04", "2027-02-02") + 1);
});
