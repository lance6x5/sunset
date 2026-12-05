/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// WCAG contrast for the palette in src/ui/styles.css, read straight from the
// stylesheet so the test can't drift from the colours the app uses.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const css = fs.readFileSync(path.join(ROOT, "src", "ui", "styles.css"), "utf8");

/** @param {string} selector the plain selector, such as ":root" */
function varsOf(selector) {
  const m = new RegExp(`${selector.replace(/[[\]"=]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(css);
  assert.ok(m, `no block for ${selector}`);
  /** @type {Record<string, string>} */
  const vars = {};
  for (const v of m[1].matchAll(/--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})\s*;/g)) vars[v[1]] = v[2];
  return vars;
}

/** @param {string} hex */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** @param {string} a @param {string} b */
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, minimum ratio, what it is]
const PAIRS = [
  ["ink", "bg", 4.5, "body text"],
  ["ink", "card", 4.5, "text on cards"],
  ["ink", "card-2", 4.5, "text in form fields"],
  ["muted", "bg", 4.5, "secondary text"],
  ["muted", "card", 4.5, "secondary text on cards"],
  ["muted", "card-2", 4.5, "secondary text in fields"],
  ["accent-ink", "accent", 4.5, "button label"],
  ["accent", "card", 4.5, "sunset button label on cards"],
  ["danger", "card", 4.5, "error text"],
  ["danger", "bg", 4.5, "error text on the page"],
  ["warn-ink", "warn-bg", 4.5, "flagged and urgent text"],
  ["focus", "bg", 3, "focus ring on the page"],
  ["focus", "card", 3, "focus ring on cards"],
  ["control", "card-2", 3, "form field boundary"],
  ["control", "card", 3, "form field boundary on cards"],
];

for (const [label, selector] of [["light", ":root"], ["dark", ':root[data-theme="dark"]']]) {
  test(`${label} theme meets WCAG AA for every text and control pair`, () => {
    const vars = varsOf(selector);
    const failures = [];
    for (const [fg, bg, min, what] of PAIRS) {
      assert.ok(vars[fg], `missing --${fg} in ${label}`);
      assert.ok(vars[bg], `missing --${bg} in ${label}`);
      const r = ratio(vars[fg], vars[bg]);
      if (r < min) failures.push(`${what}: ${vars[fg]} on ${vars[bg]} is ${r.toFixed(2)}:1, needs ${min}:1`);
    }
    assert.deepEqual(failures, []);
  });
}

test("the dark theme in the media query matches the dark override", () => {
  const media = /@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/.exec(css);
  assert.ok(media, "dark media block");
  const fromMedia = {};
  for (const v of media[1].matchAll(/--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})\s*;/g)) fromMedia[v[1]] = v[2];
  const override = varsOf(':root[data-theme="dark"]');
  for (const key of Object.keys(override)) {
    if (key.startsWith("sky")) continue;
    assert.equal(fromMedia[key], override[key], `--${key}`);
  }
});
