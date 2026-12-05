/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The screens. Each function builds a fresh element from the current state;
// the app shell swaps it in. Actions come from main.js, so these stay free of
// storage and routing.

import { CATEGORY_COLOURS, COLOURS, CATEGORIES, TIMELINE_DAYS, ALERT_CHOICES, REVIEW_AFTER_DAYS } from "../core/constants.js";
import { cycleFromInput, cycleLabel, yearlyCents } from "../core/cycle.js";
import { formatCents, parseAmountToCents } from "../core/money.js";
import { alertItems, staleSubs, timelineItems } from "../core/schedule.js";
import { checkSubscription, describeSubscription } from "../core/subscriptions.js";
import { savedSoFarCents, summarise, totalSymbol } from "../core/totals.js";
import { daysBetween } from "../core/dates.js";
import { h } from "./dom.js";
import { formatDate, daysPhrase } from "./format.js";
import { countUp } from "./motion.js";
import { donut } from "./donut.js";

/** @typedef {import("../core/state.js").AppState} AppState */
/** @typedef {import("../core/state.js").Settings} Settings */
/** @typedef {import("../core/subscriptions.js").Subscription} Subscription */
/** @typedef {import("../core/schedule.js").ScheduleItem} ScheduleItem */

/**
 * @typedef {object} Actions
 * @property {(route: string) => void} go
 * @property {(sub: Subscription) => void} save
 * @property {(id: string, card: HTMLElement | null) => void} sunset
 * @property {(id: string) => void} reviewed
 * @property {(id: string) => void} restore
 * @property {(patch: Partial<Settings>) => void} changeSettings
 * @property {(theme: string) => void} setTheme
 * @property {(kind: "json" | "csv") => void} download
 * @property {(file: File) => void} importFile
 * @property {() => void} enableAlerts
 */

/**
 * @typedef {object} Ctx
 * @property {AppState} state
 * @property {string} today
 * @property {string} theme
 * @property {string} notifyStatus
 * @property {{ ok: boolean, lines: string[] } | null} lastImport
 * @property {() => string} newId
 * @property {Actions} actions
 */

/** @param {Subscription[]} subs @param {string} today */
export function activeSubs(subs, today) {
  return subs
    .filter((s) => s.status === "active")
    .sort((a, b) => {
      const da = describeSubscription(a, today).nextRenewal;
      const db = describeSubscription(b, today).nextRenewal;
      return da.localeCompare(db) || a.name.localeCompare(b.name);
    });
}

/**
 * @param {string} title
 * @param {string} [intro]
 */
function pageHead(title, intro) {
  return h("header", { class: "page-head" },
    h("h1", { text: title, attrs: { id: "page-title", tabindex: "-1" } }),
    intro ? h("p", { class: "muted", text: intro }) : false,
  );
}

/**
 * @param {string} title
 * @param {string} text
 * @param {Node | false} [action]
 */
function emptyCard(title, text, action) {
  return h("section", { class: "card empty enter", vars: { "--i": "0" } },
    h("h2", { text: title }),
    h("p", { class: "muted", text }),
    action ?? false,
  );
}

/** @param {string} text */
function estimateNote(text) {
  return h("p", { class: "fine muted", text });
}

/** @param {ScheduleItem} item @param {string} symbol */
function alertText(item, symbol) {
  const amount = formatCents(item.amountCents, item.symbol || symbol);
  if (item.kind === "trial") {
    const tail = item.flagged ? " Cancel before you're charged if you don't want it." : "";
    return `${item.name}: the free trial ends ${daysPhrase(item.daysAway)}.${tail}`;
  }
  return `${item.name} renews ${daysPhrase(item.daysAway)} for ${amount}.`;
}

/**
 * @param {ScheduleItem} item
 * @param {number} index
 */
function timelineRow(item, index) {
  const label = item.kind === "trial" ? "Free trial ends" : "Renews";
  return h("li", {
    class: `tl-item enter${item.flagged ? " flagged" : ""}`,
    vars: { "--i": String(index), "--c": item.colour },
  },
    h("time", { class: "tl-date", attrs: { datetime: item.date }, text: formatDate(item.date) }),
    h("div", { class: "tl-body" },
      h("p", { class: "tl-name", text: item.name }),
      h("p", { class: "muted small", text: label }),
      item.flagged ? h("p", { class: "flag", text: `Trial ends ${daysPhrase(item.daysAway)}. Cancel before you're charged.` }) : false,
    ),
    h("p", { class: "tl-amount", text: formatCents(item.amountCents, item.symbol) }),
  );
}

/**
 * @param {Ctx} ctx
 * @returns {HTMLElement}
 */
export function overviewView(ctx) {
  const { state, today } = ctx;
  const active = activeSubs(state.subscriptions, today);
  const page = h("div", { class: "page" }, pageHead("Overview", "What your subscriptions cost, and what's coming up."));
  if (active.length === 0) {
    page.append(emptyCard(
      "No subscriptions yet",
      "Add the ones you pay for. Sunset totals them up and shows what renews soon.",
      h("a", { class: "btn", text: "Add your first subscription", attrs: { href: "#/edit/new" } }),
    ));
    return page;
  }

  const sum = summarise(active);
  const symbol = totalSymbol(active);
  const monthlyEl = h("p", { class: "stat-value", attrs: { "data-total": "monthly" } });
  const yearlyEl = h("p", { class: "stat-value", attrs: { "data-total": "yearly" } });
  page.append(h("section", { class: "stats", attrs: { "aria-label": "Totals" } },
    h("article", { class: "card stat enter", vars: { "--i": "0" } },
      h("p", { class: "label", text: "Per month (estimate)" }), monthlyEl),
    h("article", { class: "card stat enter", vars: { "--i": "1" } },
      h("p", { class: "label", text: "Per year (estimate)" }), yearlyEl),
    h("article", { class: "card stat enter", vars: { "--i": "2" } },
      h("p", { class: "label", text: "Active subscriptions" }),
      h("p", { class: "stat-value", text: String(active.length) })),
  ));
  countUp(monthlyEl, "monthly", sum.monthlyCents, (c) => formatCents(c, symbol));
  countUp(yearlyEl, "yearly", sum.yearlyCents, (c) => formatCents(c, symbol));

  const total = sum.monthlyCents;
  const shares = sum.byCategory.map((c) => ({
    colour: CATEGORY_COLOURS[c.category],
    share: total > 0 ? c.monthlyCents / total : 0,
    pct: total > 0 ? Math.round((c.monthlyCents * 100) / total) : 0,
    c,
  }));
  const label = `Monthly spending by category: ${shares.map((s) => `${s.c.category} ${s.pct}%`).join(", ")}`;
  page.append(h("section", { class: "card breakdown enter", vars: { "--i": "3" }, attrs: { "aria-labelledby": "breakdown-h" } },
    h("h2", { text: "Where it goes", attrs: { id: "breakdown-h" } }),
    h("div", { class: "donut-wrap" },
      donut(shares.map((s) => ({ colour: s.colour, share: s.share })), label),
      h("p", { class: "donut-centre" },
        h("span", { class: "donut-value", text: formatCents(total, symbol) }),
        h("span", { class: "muted small", text: "a month" }),
      ),
    ),
    h("ul", { class: "legend" },
      ...shares.map((s) => h("li", null,
        h("span", { class: "swatch", vars: { "--c": s.colour }, attrs: { "aria-hidden": "true" } }),
        h("span", { class: "legend-name", text: s.c.category }),
        h("span", { class: "legend-amt", text: `${formatCents(s.c.monthlyCents, symbol)} · ${s.pct}%` }),
      )),
    ),
    estimateNote("Monthly is yearly divided by 12. Weekly and every-N-day plans use 365.2425 days a year. These are estimates: real bills vary with tax, discounts and price changes."),
  ));

  const alerts = alertItems(active, today, state.settings.alertDays);
  if (alerts.length) {
    page.append(h("section", { class: "banners", attrs: { "aria-label": "Alerts" } },
      h("h2", { class: "sr", text: "Alerts" }),
      ...alerts.map((item, i) => h("p", {
        class: `banner enter${item.flagged ? " urgent" : ""}`,
        vars: { "--i": String(i) },
        attrs: { role: "status" },
        text: alertText(item, symbol),
      })),
    ));
  }

  const items = timelineItems(active, today, TIMELINE_DAYS);
  page.append(h("section", { class: "card enter", vars: { "--i": "4" }, attrs: { "aria-labelledby": "timeline-h" } },
    h("h2", { text: `Next ${TIMELINE_DAYS} days`, attrs: { id: "timeline-h" } }),
    items.length
      ? h("ol", { class: "timeline" }, ...items.map((item, i) => timelineRow(item, i)))
      : h("p", { class: "muted", text: `Nothing renews or ends in the next ${TIMELINE_DAYS} days.` }),
  ));
  return page;
}

/**
 * @param {Subscription} sub
 * @param {Ctx} ctx
 * @param {number} index
 */
function subCard(sub, ctx, index) {
  const { today, actions } = ctx;
  const d = describeSubscription(sub, today);
  const card = h("article", {
    class: "card sub enter",
    vars: { "--i": String(index), "--c": sub.colour },
    attrs: { "data-id": sub.id },
  },
    h("div", { class: "sub-head" },
      h("span", { class: "dot", attrs: { "aria-hidden": "true" } }),
      h("h3", { text: sub.name }),
      h("span", { class: "chip", text: sub.category }),
    ),
    h("p", { class: "sub-price" },
      h("span", { class: "price", text: formatCents(sub.amountCents, sub.symbol) }),
      h("span", { class: "muted", text: ` ${cycleLabel(sub.cycle).toLowerCase()}` }),
    ),
    h("p", { class: "muted small", text: `About ${formatCents(d.monthlyCents, sub.symbol)} a month, ${formatCents(d.yearlyCents, sub.symbol)} a year` }),
    h("p", null,
      "Renews ",
      h("time", { attrs: { datetime: d.nextRenewal }, text: formatDate(d.nextRenewal) }),
      ` (${daysPhrase(d.daysToRenewal)})`,
    ),
    d.trial.state === "none" || sub.trialEnd === null ? false : h("p", {
      class: d.trial.state === "ending" ? "badge warn" : "badge",
      text: d.trial.state === "ended"
        ? `Free trial ended ${formatDate(sub.trialEnd)}`
        : `Free trial ends ${formatDate(sub.trialEnd)}${d.trial.state === "ending" ? ` (${daysPhrase(d.trial.daysLeft ?? 0)})` : ""}`,
    }),
    sub.cancelUrl ? h("p", { class: "small muted" },
      "Cancel page (text only, never opened for you): ",
      h("code", { class: "wrap", text: sub.cancelUrl }),
    ) : false,
    sub.notes ? h("p", { class: "small notes", text: sub.notes }) : false,
    h("div", { class: "actions" },
      h("a", { class: "btn ghost", text: "Edit", attrs: { href: `#/edit/${sub.id}` } }),
      h("button", {
        class: "btn sunset-btn",
        text: "Sunset",
        attrs: { type: "button", "data-act": "sunset", "aria-label": `Sunset ${sub.name}` },
        on: { click: () => actions.sunset(sub.id, card) },
      }),
    ),
  );
  return card;
}

/** @param {Ctx} ctx */
export function subscriptionsView(ctx) {
  const active = activeSubs(ctx.state.subscriptions, ctx.today);
  const addLink = h("a", { class: "btn", text: "Add", attrs: { href: "#/edit/new", "data-act": "add" } });
  const page = h("div", { class: "page" }, pageHead("Subscriptions", "Tap Edit to change a plan, or Sunset to cancel one."), h("p", { class: "page-action" }, addLink));
  if (active.length === 0) {
    page.append(emptyCard("Nothing here yet", "Add a subscription to see its cost and renewal date.", h("a", { class: "btn", text: "Add a subscription", attrs: { href: "#/edit/new" } })));
    return page;
  }
  page.append(h("ul", { class: "cards" }, ...active.map((s, i) => h("li", null, subCard(s, ctx, i)))));
  return page;
}

/**
 * The add and edit form.
 * @param {Ctx} ctx
 * @param {Subscription | null} existing
 */
export function formView(ctx, existing) {
  const v = existing ?? null;
  const page = h("div", { class: "page" }, pageHead(
    v ? `Edit ${v.name}` : "Add a subscription",
    "Amounts are kept in cents, so totals are exact. Every field is saved on this device only.",
  ));
  const form = h("form", { class: "card form enter", attrs: { novalidate: "", id: "sub-form", "aria-labelledby": "page-title" } });

  const errorBox = h("div", { class: "errors", attrs: { id: "form-errors", role: "alert", "aria-live": "assertive" } });
  errorBox.hidden = true;
  form.append(errorBox);

  const name = textInput("f-name", v?.name ?? "", { maxlength: "60", required: "", autocomplete: "off" });
  const amount = textInput("f-amount", v ? (v.amountCents / 100).toFixed(2) : "", { inputmode: "decimal", placeholder: "9.99", required: "" });
  const symbol = textInput("f-symbol", v?.symbol ?? "$", { maxlength: "4", required: "" });
  const cycleSel = selectInput("f-cycle", [
    ["monthly", "Monthly"], ["weekly", "Weekly"], ["yearly", "Yearly"], ["days", "Every N days"],
  ], v ? (v.cycle.kind) : "monthly");
  const every = numberInput("f-every", v?.cycle.kind === "days" ? String(v.cycle.n) : "14");
  const everyField = labelled("f-every", "Every how many days", every, "Between 1 and 3650.");
  everyField.hidden = !(v?.cycle.kind === "days");
  cycleSel.addEventListener("change", () => {
    everyField.hidden = cycleSel.value !== "days";
  });
  const renewal = dateInput("f-renewal", v?.anchor ?? "");
  const category = selectInput("f-category", CATEGORIES.map((c) => [c, c]), v?.category ?? "Other");
  const trial = dateInput("f-trial", v?.trialEnd ?? "");
  const cancelUrl = textInput("f-cancel-url", v?.cancelUrl ?? "", { type: "url", inputmode: "url", placeholder: "https://" });
  const notes = h("textarea", { attrs: { id: "f-notes", name: "notes", rows: "3", maxlength: "500" } });
  notes.value = v?.notes ?? "";

  const colourName = "colour";
  const currentColour = v?.colour ?? COLOURS[0];
  const swatches = h("div", { class: "swatches", attrs: { role: "radiogroup", "aria-label": "Colour" } },
    ...COLOURS.map((hex, i) => {
      const input = h("input", { attrs: { type: "radio", name: colourName, value: hex, id: `colour-${i}` } });
      input.checked = hex === currentColour;
      return h("label", { class: "swatch-pick", vars: { "--c": hex } },
        input,
        h("span", { class: "sr", text: `Colour ${i + 1}` }),
      );
    }),
  );

  form.append(
    labelled("f-name", "Name", name, "For example, Streamflix."),
    h("div", { class: "row-2" },
      labelled("f-amount", "Price", amount, "The amount you pay each time."),
      labelled("f-symbol", "Currency symbol", symbol, "$, £, €, ₹ and so on."),
    ),
    h("div", { class: "row-2" },
      labelled("f-cycle", "Billing cycle", cycleSel),
      everyField,
    ),
    labelled("f-renewal", "Next renewal date", renewal, "A day it bills on. Later renewals are worked out from it, so month ends stay right."),
    h("div", { class: "row-2" },
      labelled("f-category", "Category", category),
      labelled("f-trial", "Free trial ends", trial, "Leave empty if there's no trial."),
    ),
    labelled("f-cancel-url", "Cancel page", cancelUrl, "Saved as text. Sunset never opens it for you."),
    labelled("f-notes", "Notes", notes),
    h("fieldset", { class: "field" },
      h("legend", { text: "Colour" }),
      swatches,
    ),
    h("div", { class: "actions" },
      h("button", { class: "btn", text: v ? "Save changes" : "Add subscription", attrs: { type: "submit", id: "f-save" } }),
      h("a", { class: "btn ghost", text: "Cancel", attrs: { href: "#/subs" } }),
    ),
  );

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    clearErrors(form);
    const fd = new FormData(form);
    const text = (/** @type {string} */ key) => String(fd.get(key) ?? "").trim();
    const cycle = cycleFromInput(text("cycle"), text("every"));
    const colour = String(fd.get(colourName) ?? currentColour);
    const raw = {
      id: v?.id ?? ctx.newId(),
      name: text("name"),
      amountCents: parseAmountToCents(text("amount")) ?? 0,
      symbol: text("symbol"),
      cycle: cycle ?? { kind: "monthly" },
      anchor: text("renewal"),
      category: text("category"),
      trialEnd: text("trial") || null,
      cancelUrl: text("cancel-url"),
      notes: text("notes"),
      colour,
      status: v?.status ?? "active",
      createdOn: v?.createdOn ?? ctx.today,
      lastReviewed: ctx.today,
      cancelledOn: v?.cancelledOn ?? null,
    };
    const checked = checkSubscription(raw);
    if (!checked.ok) {
      showErrors(form, errorBox, checked.errors);
      return;
    }
    ctx.actions.save(checked.value);
  });

  page.append(form);
  return page;
}

/**
 * @param {string} id @param {string} value @param {Record<string, string>} [attrs]
 */
function textInput(id, value, attrs = {}) {
  const el = h("input", { attrs: { id, name: id.replace(/^f-/, ""), type: "text", ...attrs } });
  el.value = value;
  return el;
}

/** @param {string} id @param {string} value */
function dateInput(id, value) {
  const el = h("input", { attrs: { id, name: id.replace(/^f-/, ""), type: "date" } });
  el.value = value;
  return el;
}

/** @param {string} id @param {[string, string][]} options @param {string} value */
function selectInput(id, options, value) {
  const el = h("select", { attrs: { id, name: id.replace(/^f-/, "") } },
    ...options.map(([v, label]) => {
      const o = h("option", { text: label, attrs: { value: v } });
      o.selected = v === value;
      return o;
    }),
  );
  return el;
}

/** @param {string} id @param {string} value */
function numberInput(id, value) {
  const el = h("input", { attrs: { id, name: "every", type: "number", min: "1", max: "3650", step: "1", inputmode: "numeric" } });
  el.value = value;
  return el;
}

/**
 * A field with its label, an optional hint and an error line.
 * @param {string} id
 * @param {string} text
 * @param {HTMLElement} control
 * @param {string} [hint]
 */
function labelled(id, text, control, hint) {
  const hintEl = hint ? h("p", { class: "hint", text: hint, attrs: { id: `${id}-hint` } }) : false;
  const err = h("p", { class: "field-error", attrs: { id: `${id}-error` } });
  err.hidden = true;
  if (hint) control.setAttribute("aria-describedby", `${id}-hint ${id}-error`);
  else control.setAttribute("aria-describedby", `${id}-error`);
  return h("div", { class: "field" }, h("label", { text, attrs: { for: id } }), control, hintEl, err);
}

/**
 * Which field a validation message is about, by the label it starts with.
 * Messages about the colour appear only in the summary box.
 * @type {[string, string][]}
 */
const FIELD_FOR = [
  ["Name", "f-name"], ["Amount", "f-amount"], ["Currency symbol", "f-symbol"], ["Billing cycle", "f-cycle"],
  ["Renewal date", "f-renewal"], ["Category", "f-category"], ["Free trial end", "f-trial"],
  ["Cancel page", "f-cancel-url"], ["Notes", "f-notes"],
];

/** @param {HTMLFormElement} form */
function clearErrors(form) {
  for (const el of form.querySelectorAll("[aria-invalid]")) el.removeAttribute("aria-invalid");
  for (const p of form.querySelectorAll(".field-error")) {
    p.textContent = "";
    if (p instanceof HTMLElement) p.hidden = true;
  }
}

/**
 * Lists every problem, marks the fields that are wrong, and moves focus to the first.
 * @param {HTMLFormElement} form
 * @param {HTMLElement} box
 * @param {string[]} messages
 */
function showErrors(form, box, messages) {
  box.hidden = false;
  box.replaceChildren(h("p", { text: "Please fix these to save:" }), h("ul", null, ...messages.map((m) => h("li", { text: m }))));
  /** @type {HTMLElement | null} */
  let first = null;
  for (const message of messages) {
    const match = FIELD_FOR.find(([label]) => message.startsWith(label));
    if (!match) continue;
    const control = form.querySelector(`#${match[1]}`);
    const errEl = form.querySelector(`#${match[1]}-error`);
    if (errEl instanceof HTMLElement) {
      errEl.textContent = message;
      errEl.hidden = false;
    }
    if (control instanceof HTMLElement) {
      control.setAttribute("aria-invalid", "true");
      first ??= control;
    }
  }
  (first ?? box).focus();
}

/** @param {Ctx} ctx */
export function foundView(ctx) {
  const active = activeSubs(ctx.state.subscriptions, ctx.today);
  const stale = staleSubs(active, ctx.today);
  const page = h("div", { class: "page" }, pageHead(
    "Found",
    `Subscriptions you haven't touched in ${REVIEW_AFTER_DAYS} days. Tick the ones you still use, or sunset the rest.`,
  ));
  if (stale.length === 0) {
    page.append(emptyCard("Nothing to review", `Every subscription has been touched in the last ${REVIEW_AFTER_DAYS} days.`));
    return page;
  }
  page.append(h("p", { class: "muted", text: `${stale.length} to review` }));
  page.append(h("ul", { class: "cards review" }, ...stale.map((s, i) => reviewRow(s, ctx, i))));
  return page;
}

/**
 * @param {Subscription} s
 * @param {Ctx} ctx
 * @param {number} index
 */
function reviewRow(s, ctx, index) {
  const since = daysBetween(s.lastReviewed ?? s.createdOn, ctx.today);
  const box = h("input", { attrs: { type: "checkbox", id: `review-${s.id}`, "data-act": "reviewed" } });
  const row = h("li", { class: "card review-row enter", vars: { "--i": String(index), "--c": s.colour } },
    h("label", { class: "check-row", attrs: { for: `review-${s.id}` } },
      box,
      h("span", { class: "check-mark", attrs: { "aria-hidden": "true" } }),
      h("span", null,
        h("span", { class: "tl-name", text: `Still using ${s.name}` }),
        h("span", { class: "muted small block", text: `Last touched ${since} days ago · ${formatCents(s.amountCents, s.symbol)} ${cycleLabel(s.cycle).toLowerCase()}` }),
      ),
    ),
    h("div", { class: "actions" },
      h("button", {
        class: "btn sunset-btn",
        text: "Sunset",
        attrs: { type: "button", "data-act": "sunset", "aria-label": `Sunset ${s.name}` },
        on: { click: () => ctx.actions.sunset(s.id, row) },
      }),
    ),
  );
  box.addEventListener("change", () => {
    if (!box.checked) return;
    box.disabled = true;
    row.classList.add("ticked");
    setTimeout(() => ctx.actions.reviewed(s.id), 500);
  });
  return row;
}

/** @param {Ctx} ctx */
export function historyView(ctx) {
  const cancelled = ctx.state.subscriptions
    .filter((s) => s.status === "cancelled" && s.cancelledOn !== null)
    .sort((a, b) => (b.cancelledOn ?? "").localeCompare(a.cancelledOn ?? ""));
  const page = h("div", { class: "page" }, pageHead("History", "Subscriptions you've sunset, and the money they're no longer taking."));
  if (cancelled.length === 0) {
    page.append(emptyCard("No sunsets yet", "When you cancel something, it lands here with the money it saves you."));
    return page;
  }
  const yearlyTotal = cancelled.reduce((acc, s) => acc + yearlyCents(s.amountCents, s.cycle), 0);
  const savedTotal = cancelled.reduce((acc, s) => acc + savedSoFarCents(yearlyCents(s.amountCents, s.cycle), s.cancelledOn ?? ctx.today, ctx.today), 0);
  const symbol = totalSymbol(cancelled);
  const yearEl = h("p", { class: "stat-value", attrs: { "data-total": "history-year" } });
  const savedEl = h("p", { class: "stat-value", attrs: { "data-total": "history-saved" } });
  page.append(h("section", { class: "stats" },
    h("article", { class: "card stat enter", vars: { "--i": "0" } }, h("p", { class: "label", text: "Saving per year" }), yearEl),
    h("article", { class: "card stat enter", vars: { "--i": "1" } }, h("p", { class: "label", text: "Saved so far (estimate)" }), savedEl),
  ));
  countUp(yearEl, "history-year", yearlyTotal, (c) => formatCents(c, symbol));
  countUp(savedEl, "history-saved", savedTotal, (c) => formatCents(c, symbol));
  page.append(h("ul", { class: "cards" }, ...cancelled.map((s, i) => {
    const yearly = yearlyCents(s.amountCents, s.cycle);
    const saved = savedSoFarCents(yearly, s.cancelledOn ?? ctx.today, ctx.today);
    return h("li", { class: "history-item enter", vars: { "--i": String(i) } },
      h("article", { class: "card faded", attrs: { "data-id": s.id } },
        h("h3", { text: s.name }),
        h("p", { class: "muted small", text: `Sunset on ${formatDate(s.cancelledOn ?? ctx.today)}` }),
        h("p", null, `Saves ${formatCents(yearly, s.symbol)} a year. Saved so far: ${formatCents(saved, s.symbol)}.`),
        h("div", { class: "actions" },
          h("button", { class: "btn ghost", text: "Bring back", attrs: { type: "button", "data-act": "restore", "aria-label": `Bring back ${s.name}` },
            on: { click: () => ctx.actions.restore(s.id) } }),
        ),
      ),
    );
  })));
  return page;
}

/** @param {Ctx} ctx */
export function dataView(ctx) {
  const { state, actions, lastImport } = ctx;
  const page = h("div", { class: "page" }, pageHead("Your data", "Everything stays on this device. Sunset makes no network requests."));

  const importInput = h("input", { attrs: { type: "file", id: "import-file", accept: ".json,application/json" } });
  importInput.addEventListener("change", () => {
    const file = importInput.files?.[0];
    if (file) actions.importFile(file);
    importInput.value = "";
  });
  const importResult = h("div", { class: "result", attrs: { id: "import-result", role: "status", "aria-live": "polite" } },
    lastImport ? h("ul", null, ...lastImport.lines.map((line) => h("li", { text: line }))) : false,
  );

  const alertSelect = h("select", { attrs: { id: "set-alert", name: "alert-days" } },
    ...ALERT_CHOICES.map((d) => {
      const o = h("option", { text: d === 1 ? "1 day before" : `${d} days before`, attrs: { value: String(d) } });
      o.selected = d === state.settings.alertDays;
      return o;
    }),
  );
  alertSelect.addEventListener("change", () => actions.changeSettings({ alertDays: Number(alertSelect.value) }));

  const sound = h("input", { attrs: { type: "checkbox", id: "set-sound" } });
  sound.checked = state.settings.sound;
  sound.addEventListener("change", () => actions.changeSettings({ sound: sound.checked }));

  const themeSelect = h("select", { attrs: { id: "set-theme", name: "theme" } },
    h("option", { text: "Match my device", attrs: { value: "system" } }),
    h("option", { text: "Light", attrs: { value: "light" } }),
    h("option", { text: "Dark", attrs: { value: "dark" } }),
  );
  themeSelect.value = ctx.theme;
  themeSelect.addEventListener("change", () => actions.setTheme(themeSelect.value));

  const notifyButton = h("button", {
    class: "btn ghost",
    text: "Turn on notifications",
    attrs: { type: "button", id: "enable-alerts" },
    on: { click: () => actions.enableAlerts() },
  });

  page.append(
    h("section", { class: "card", attrs: { "aria-labelledby": "backup-h" } },
      h("h2", { text: "Backup and export", attrs: { id: "backup-h" } }),
      h("p", { class: "muted", text: "Export everything as JSON to keep a copy or move to another computer. Imports are checked entry by entry, and nothing changes if any entry is wrong." }),
      h("div", { class: "actions wrap-row" },
        h("button", { class: "btn", text: "Export JSON", attrs: { type: "button", "data-act": "export-json" }, on: { click: () => actions.download("json") } }),
        h("button", { class: "btn ghost", text: "Export CSV for spreadsheets", attrs: { type: "button", "data-act": "export-csv" }, on: { click: () => actions.download("csv") } }),
      ),
      h("div", { class: "field" },
        h("label", { text: "Import a JSON export", attrs: { for: "import-file" } }),
        importInput,
      ),
      importResult,
    ),
    h("section", { class: "card", attrs: { "aria-labelledby": "alerts-h" } },
      h("h2", { text: "Alerts", attrs: { id: "alerts-h" } }),
      h("div", { class: "field" },
        h("label", { text: "Warn me about renewals and trial endings", attrs: { for: "set-alert" } }),
        alertSelect,
      ),
      h("p", { class: "muted small", text: "Banners on the Overview always show. Notifications only appear while Sunset is open, and each alert is announced once." }),
      h("div", { class: "actions" }, notifyButton),
      h("p", { class: "muted small", attrs: { id: "notify-status", role: "status" }, text: ctx.notifyStatus }),
    ),
    h("section", { class: "card", attrs: { "aria-labelledby": "look-h" } },
      h("h2", { text: "Look and sound", attrs: { id: "look-h" } }),
      h("div", { class: "field" },
        h("label", { text: "Theme", attrs: { for: "set-theme" } }),
        themeSelect,
      ),
      h("label", { class: "check-line" }, sound, " Play a soft chime with celebrations (off by default)"),
    ),
  );
  return page;
}
