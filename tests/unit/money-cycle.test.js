/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatCents, parseAmountToCents, plainCents } from "../../src/core/money.js";
import { cycleFromInput, isValidCycle, monthlyCents, periodsPerYear, yearlyCents } from "../../src/core/cycle.js";
import { YEAR_DAYS } from "../../src/core/constants.js";

test("parseAmountToCents reads prices as whole cents", () => {
  assert.equal(parseAmountToCents("9.99"), 999);
  assert.equal(parseAmountToCents("9.9"), 990);
  assert.equal(parseAmountToCents("9"), 900);
  assert.equal(parseAmountToCents(" 1234.5 "), 123450);
  assert.equal(parseAmountToCents("0.01"), 1);
  assert.equal(parseAmountToCents("0"), 0);
  for (const bad of ["", "abc", "1.234", "-5", "1,000", "1e3", ".5", "9.", "1234567890"]) {
    assert.equal(parseAmountToCents(bad), null, bad);
  }
});

test("formatCents groups thousands and keeps two decimals", () => {
  assert.equal(formatCents(999, "$"), "$9.99");
  assert.equal(formatCents(123456789, "£"), "£1,234,567.89");
  assert.equal(formatCents(5, "€"), "€0.05");
  assert.equal(formatCents(0, "$"), "$0.00");
  assert.equal(formatCents(-250, "$"), "-$2.50");
  assert.equal(formatCents(10000, "CHF"), "CHF 100.00");
  assert.equal(plainCents(123456), "1234.56");
  assert.equal(plainCents(7), "0.07");
});

test("monthly plans are 12 charges a year", () => {
  assert.equal(periodsPerYear({ kind: "monthly" }), 12);
  assert.equal(monthlyCents(999, { kind: "monthly" }), 999);
  assert.equal(yearlyCents(999, { kind: "monthly" }), 11988);
});

test("yearly plans convert to a monthly estimate by dividing by 12, rounded to the cent", () => {
  assert.equal(yearlyCents(12000, { kind: "yearly" }), 12000);
  assert.equal(monthlyCents(12000, { kind: "yearly" }), 1000);
  assert.equal(monthlyCents(9999, { kind: "yearly" }), 833);
  assert.equal(monthlyCents(10000, { kind: "yearly" }), 833);
});

test("weekly plans use the average Gregorian year in days", () => {
  assert.equal(periodsPerYear({ kind: "weekly" }), YEAR_DAYS / 7);
  assert.equal(yearlyCents(1000, { kind: "weekly" }), Math.round((1000 * YEAR_DAYS) / 7));
  assert.equal(monthlyCents(1000, { kind: "weekly" }), Math.round((1000 * YEAR_DAYS) / 7 / 12));
});

test("every-N-day plans scale with 365.2425 / N", () => {
  assert.equal(periodsPerYear({ kind: "days", n: 10 }), YEAR_DAYS / 10);
  assert.equal(yearlyCents(500, { kind: "days", n: 30 }), Math.round((500 * YEAR_DAYS) / 30));
  // A 7-day plan and a weekly plan are the same cycle.
  assert.equal(yearlyCents(4321, { kind: "days", n: 7 }), yearlyCents(4321, { kind: "weekly" }));
});

test("cycleFromInput and isValidCycle guard the billing cycle", () => {
  assert.deepEqual(cycleFromInput("monthly", ""), { kind: "monthly" });
  assert.deepEqual(cycleFromInput("days", " 14 "), { kind: "days", n: 14 });
  assert.deepEqual(cycleFromInput("days", "abc"), { kind: "days", n: 0 });
  assert.equal(cycleFromInput("fortnightly", ""), null);
  assert.equal(isValidCycle({ kind: "days", n: 3650 }), true);
  assert.equal(isValidCycle({ kind: "days", n: 3651 }), false);
  assert.equal(isValidCycle({ kind: "days", n: 0 }), false);
  assert.equal(isValidCycle({ kind: "days", n: 2.5 }), false);
  assert.equal(isValidCycle({ kind: "daily" }), false);
  assert.equal(isValidCycle(null), false);
});
