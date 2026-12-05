/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { exportJson, parseImport, toCsv, csvCell } from "../../src/core/transfer.js";
import { checkSubscription } from "../../src/core/subscriptions.js";
import { emptyState, parseStoredState, serialiseState, STORAGE_VERSION } from "../../src/core/state.js";

const good = {
  id: "abc-1",
  name: "Streamflix",
  amountCents: 1599,
  symbol: "$",
  cycle: { kind: "monthly" },
  anchor: "2026-12-31",
  category: "Streaming",
  trialEnd: null,
  cancelUrl: "https://example.com/cancel",
  notes: "Family plan",
  colour: "#E0533A",
  status: "active",
  createdOn: "2026-06-01",
  lastReviewed: null,
  cancelledOn: null,
};

/** @param {Record<string, unknown>} changes */
function withSub(changes) {
  return { ...good, ...changes };
}

/** @param {unknown[]} subscriptions */
function exportOf(subscriptions) {
  return JSON.stringify({ app: "sunset", format: 1, exportedOn: "2026-12-04", subscriptions });
}

test("a valid subscription passes and keeps only known fields", () => {
  const r = checkSubscription({ ...good, extra: "dropped", name: "  Streamflix  " });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.value.name, "Streamflix");
  assert.equal("extra" in r.value, false);
});

test("each bad field is reported with a friendly message", () => {
  const cases = [
    [{ name: "" }, "Name"],
    [{ name: "x".repeat(61) }, "Name"],
    [{ amountCents: 0 }, "Amount"],
    [{ amountCents: 1.5 }, "Amount"],
    [{ amountCents: "1599" }, "Amount"],
    [{ symbol: "" }, "Currency symbol"],
    [{ cycle: { kind: "fortnightly" } }, "Billing cycle"],
    [{ cycle: { kind: "days", n: 0 } }, "Billing cycle"],
    [{ anchor: "2026-02-29" }, "Renewal date"],
    [{ category: "Gaming" }, "Category"],
    [{ trialEnd: "2026-13-01" }, "Free trial end"],
    [{ cancelUrl: "javascript:alert(1)" }, "Cancel page"],
    [{ cancelUrl: "x".repeat(301) }, "Cancel page"],
    [{ notes: "x".repeat(501) }, "Notes"],
    [{ colour: "red" }, "Colour"],
    [{ status: "paused" }, "Status"],
    [{ id: "has space" }, "The id"],
    [{ status: "cancelled", cancelledOn: null }, "Cancelled date"],
  ];
  for (const [change, label] of cases) {
    const r = checkSubscription(withSub(change));
    assert.equal(r.ok, false, JSON.stringify(change));
    if (!r.ok) assert.ok(r.errors.some((e) => e.startsWith(label)), `${label}: ${r.errors.join(" | ")}`);
  }
  assert.equal(checkSubscription("nope").ok, false);
  assert.equal(checkSubscription(null).ok, false);
});

test("an empty cancel page and an empty trial end are fine", () => {
  assert.equal(checkSubscription(withSub({ cancelUrl: "", trialEnd: "" })).ok, true);
});

test("export and import round-trip the subscriptions", () => {
  const text = exportJson([withSub({})], "2026-12-04");
  const r = parseImport(text);
  assert.equal(r.ok, true);
  if (r.ok) assert.deepEqual(r.subscriptions, [withSub({})]);
});

test("import rejects text that isn't JSON, other apps' files and wrong formats", () => {
  assert.equal(parseImport("{not json").ok, false);
  assert.equal(parseImport(JSON.stringify({ app: "other", format: 1, subscriptions: [] })).ok, false);
  assert.equal(parseImport(JSON.stringify({ app: "sunset", format: 9, subscriptions: [] })).ok, false);
  assert.equal(parseImport(JSON.stringify({ app: "sunset", format: 1 })).ok, false);
  assert.equal(parseImport("[]").ok, false);
  assert.equal(parseImport("x".repeat(2_000_001)).ok, false);
});

test("import reports the row that is wrong and imports nothing", () => {
  const r = parseImport(exportOf([good, withSub({ id: "bad", amountCents: -4 })]));
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.errors.length, 1);
    assert.match(r.errors[0], /^Subscription 2: Amount/);
  }
});

test("import rejects duplicate ids within the file", () => {
  const r = parseImport(exportOf([good, withSub({ name: "Other" })]));
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.errors[0], /appears more than once/);
});

test("import caps the number of subscriptions", () => {
  const many = Array.from({ length: 501 }, (_, i) => withSub({ id: `s${i}` }));
  assert.equal(parseImport(exportOf(many)).ok, false);
});

test("CSV cells are quoted when needed and guarded against spreadsheet formulas", () => {
  assert.equal(csvCell("plain"), "plain");
  assert.equal(csvCell("a,b"), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell("line\nbreak"), '"line\nbreak"');
  assert.equal(csvCell("=HYPERLINK(\"x\")"), "\"'=HYPERLINK(\"\"x\"\")\"");
  assert.equal(csvCell("+1"), "'+1");
  assert.equal(csvCell("-2"), "'-2");
  assert.equal(csvCell(null), "");
  assert.equal(csvCell(12.5), "12.5");
});

test("CSV has a header and one line per subscription", () => {
  const csv = toCsv([withSub({})], "2026-12-04");
  const lines = csv.trimEnd().split("\r\n");
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^Name,Category,Price,Currency,Billing/);
  assert.match(lines[1], /^Streamflix,Streaming,15\.99,\$,Monthly,15\.99,191\.88,2026-12-31,/);
});

test("stored state round-trips and damaged entries are skipped, not fatal", () => {
  const state = emptyState();
  state.subscriptions.push(good);
  state.settings.lastMonthlyCents = 1599;
  const back = parseStoredState(serialiseState(state));
  assert.equal(back.ok, true);
  if (back.ok) {
    assert.deepEqual(back.state.subscriptions, [good]);
    assert.equal(back.state.settings.lastMonthlyCents, 1599);
    assert.equal(back.skipped, 0);
  }
  const damaged = JSON.stringify({ version: STORAGE_VERSION, subscriptions: [good, { name: "broken" }], settings: {} });
  const partly = parseStoredState(damaged);
  assert.equal(partly.ok, true);
  if (partly.ok) {
    assert.equal(partly.skipped, 1);
    assert.equal(partly.state.subscriptions.length, 1);
    assert.equal(partly.state.settings.alertDays, 7);
  }
});

test("stored state rejects unknown versions and bad JSON with a reason", () => {
  assert.equal(parseStoredState("{").ok, false);
  assert.equal(parseStoredState(JSON.stringify({ version: 99, subscriptions: [] })).ok, false);
  assert.equal(parseStoredState(JSON.stringify({ version: 1, subscriptions: "x" })).ok, false);
});

test("settings are sanitised: unknown alert windows and junk values fall back", () => {
  const r = parseStoredState(JSON.stringify({
    version: 1,
    subscriptions: [],
    settings: { alertDays: 5, sound: "yes", lastMonthlyCents: -3, notified: ["ok", 7, "x".repeat(300)] },
  }));
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.state.settings.alertDays, 7);
    assert.equal(r.state.settings.sound, false);
    assert.equal(r.state.settings.lastMonthlyCents, null);
    assert.deepEqual(r.state.settings.notified, ["ok"]);
  }
});
