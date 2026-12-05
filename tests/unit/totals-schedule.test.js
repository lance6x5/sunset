/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES } from "../../src/core/constants.js";
import { summarise, totalSymbol, isBigDrop, savedSoFarCents } from "../../src/core/totals.js";
import { trialInfo } from "../../src/core/trial.js";
import { alertItems, staleSubs, timelineItems } from "../../src/core/schedule.js";
import { describeSubscription } from "../../src/core/subscriptions.js";

/** @param {Partial<import("../../src/core/subscriptions.js").Subscription>} over */
function sub(over = {}) {
  return {
    id: "s1", name: "Thing", amountCents: 999, symbol: "$", cycle: { kind: "monthly" }, anchor: "2026-12-10",
    category: "Other", trialEnd: null, cancelUrl: "", notes: "", colour: "#E0533A", status: "active",
    createdOn: "2026-06-01", lastReviewed: null, cancelledOn: null, ...over,
  };
}

/** Deterministic pseudo-random numbers, so the test is repeatable. */
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

test("category totals add up exactly to the total, in cents", () => {
  const rand = rng(42);
  for (let round = 0; round < 50; round++) {
    /** @type {import("../../src/core/subscriptions.js").Subscription[]} */
    const subs = [];
    const n = 1 + Math.floor(rand() * 40);
    for (let i = 0; i < n; i++) {
      const kinds = [{ kind: "weekly" }, { kind: "monthly" }, { kind: "yearly" }, { kind: "days", n: 1 + Math.floor(rand() * 400) }];
      subs.push(sub({
        id: `s${round}-${i}`,
        amountCents: 1 + Math.floor(rand() * 99999),
        cycle: kinds[Math.floor(rand() * kinds.length)],
        category: CATEGORIES[Math.floor(rand() * CATEGORIES.length)],
      }));
    }
    const total = summarise(subs);
    const monthlySum = total.byCategory.reduce((acc, c) => acc + c.monthlyCents, 0);
    const yearlySum = total.byCategory.reduce((acc, c) => acc + c.yearlyCents, 0);
    const countSum = total.byCategory.reduce((acc, c) => acc + c.count, 0);
    assert.equal(monthlySum, total.monthlyCents, `monthly, round ${round}`);
    assert.equal(yearlySum, total.yearlyCents, `yearly, round ${round}`);
    assert.equal(countSum, total.count);
    assert.equal(Number.isInteger(total.monthlyCents), true);
  }
});

test("summarise sorts categories by monthly cost and handles an empty list", () => {
  const s = summarise([
    sub({ id: "a", category: "Music", amountCents: 500 }),
    sub({ id: "b", category: "Cloud", amountCents: 2000 }),
    sub({ id: "c", category: "Music", amountCents: 500 }),
  ]);
  assert.deepEqual(s.byCategory.map((c) => c.category), ["Cloud", "Music"]);
  assert.equal(s.byCategory[1].count, 2);
  assert.equal(s.monthlyCents, 3000);
  assert.deepEqual(summarise([]), { count: 0, monthlyCents: 0, yearlyCents: 0, byCategory: [] });
});

test("totalSymbol picks the most common symbol", () => {
  assert.equal(totalSymbol([]), "$");
  assert.equal(totalSymbol([sub({ symbol: "£" }), sub({ id: "x", symbol: "$" }), sub({ id: "y", symbol: "$" })]), "$");
});

test("a drop of at least 10% is a celebration, anything less is not", () => {
  assert.equal(isBigDrop(null, 100), false);
  assert.equal(isBigDrop(0, 0), false);
  assert.equal(isBigDrop(1000, 900), true, "exactly 10%");
  assert.equal(isBigDrop(1000, 901), false, "9.9%");
  assert.equal(isBigDrop(1000, 1200), false, "a rise");
  assert.equal(isBigDrop(2599, 1000), true);
});

test("savings so far pro-rate the yearly cost by days since cancelling", () => {
  assert.equal(savedSoFarCents(36500, "2026-12-01", "2026-12-01"), 0);
  assert.equal(savedSoFarCents(36524, "2026-01-01", "2027-01-01"), Math.round((36524 * 365) / 365.2425));
  assert.equal(savedSoFarCents(10000, "2026-12-10", "2026-12-01"), 0, "never negative");
});

test("trial maths: days left, the 3-day flag and the ended state", () => {
  assert.deepEqual(trialInfo(null, "2026-12-04"), { state: "none", daysLeft: null });
  assert.deepEqual(trialInfo("2026-12-10", "2026-12-04"), { state: "running", daysLeft: 6 });
  assert.deepEqual(trialInfo("2026-12-07", "2026-12-04"), { state: "ending", daysLeft: 3 });
  assert.deepEqual(trialInfo("2026-12-04", "2026-12-04"), { state: "ending", daysLeft: 0 });
  assert.deepEqual(trialInfo("2026-12-03", "2026-12-04"), { state: "ended", daysLeft: -1 });
  // Across a year end and a leap February.
  assert.equal(trialInfo("2027-03-01", "2027-02-26").daysLeft, 3);
  assert.equal(trialInfo("2028-03-01", "2028-02-27").daysLeft, 3);
});

test("timeline covers the next 60 days inclusive and nothing beyond", () => {
  const today = "2026-12-04";
  const subs = [
    sub({ id: "day60", name: "Edge", anchor: "2027-02-02", cycle: { kind: "monthly" } }),
    sub({ id: "day61", name: "Past", anchor: "2027-02-03", cycle: { kind: "monthly" } }),
    sub({ id: "today", name: "Today", anchor: "2026-12-04", cycle: { kind: "yearly" } }),
    sub({ id: "gone", name: "Cancelled", anchor: "2026-12-10", status: "cancelled", cancelledOn: "2026-11-01" }),
  ];
  const items = timelineItems(subs, today);
  const names = items.map((i) => `${i.name}@${i.date}`);
  assert.ok(names.includes("Edge@2027-02-02"));
  assert.ok(!names.some((n) => n.startsWith("Past")));
  assert.ok(names.includes("Today@2026-12-04"));
  assert.ok(!names.some((n) => n.startsWith("Cancelled")));
  assert.deepEqual(items.map((i) => i.date), [...items.map((i) => i.date)].sort());
  assert.equal(items[0].daysAway, 0);
});

test("timeline flags a free trial ending within 3 days, and lists trial endings in the window", () => {
  const today = "2026-12-04";
  const items = timelineItems([
    sub({ id: "t1", name: "Soon", anchor: "2026-12-20", trialEnd: "2026-12-06" }),
    sub({ id: "t2", name: "Later", anchor: "2026-12-20", trialEnd: "2026-12-20" }),
    sub({ id: "t3", name: "Gone", anchor: "2026-12-20", trialEnd: "2026-12-01" }),
  ], today);
  const trials = items.filter((i) => i.kind === "trial");
  assert.deepEqual(trials.map((t) => [t.name, t.flagged]), [["Soon", true], ["Later", false]]);
});

test("alerts use the chosen number of days, inclusive", () => {
  const subs = [sub({ id: "a", name: "A", anchor: "2026-12-11" }), sub({ id: "b", name: "B", anchor: "2026-12-12" })];
  assert.deepEqual(alertItems(subs, "2026-12-04", 7).map((i) => i.name), ["A"]);
  assert.deepEqual(alertItems(subs, "2026-12-04", 8).map((i) => i.name), ["A", "B"]);
  assert.deepEqual(alertItems(subs, "2026-12-04", 0), []);
});

test("Found lists subscriptions untouched for 90 days or more, from 89 days to 90", () => {
  const today = "2026-12-04";
  const subs = [
    sub({ id: "old", name: "Old", createdOn: "2026-09-05", lastReviewed: null }), // 90 days
    sub({ id: "recent", name: "Recent", createdOn: "2026-09-06", lastReviewed: null }), // 89 days
    sub({ id: "reviewed", name: "Reviewed", createdOn: "2026-01-01", lastReviewed: "2026-11-20" }),
    sub({ id: "gone", name: "Gone", createdOn: "2026-01-01", status: "cancelled", cancelledOn: "2026-02-01" }),
  ];
  assert.deepEqual(staleSubs(subs, today).map((s) => s.id), ["old"]);
});

test("describeSubscription derives monthly, yearly, next renewal and trial", () => {
  const d = describeSubscription(sub({ amountCents: 12000, cycle: { kind: "yearly" }, anchor: "2026-01-31", trialEnd: "2026-12-05" }), "2026-12-04");
  assert.equal(d.yearlyCents, 12000);
  assert.equal(d.monthlyCents, 1000);
  assert.equal(d.nextRenewal, "2027-01-31");
  assert.equal(d.daysToRenewal, 58);
  assert.equal(d.trial.state, "ending");
});
