# Sunset

Sunset is a subscription tracker. It shows what your recurring charges really cost per month and per year, what renews soon, and helps you cancel the ones you forgot.

Use it online: https://lance6x5.github.io/sunset/

Everything stays on your device. Sunset makes no network requests, and it never opens a cancel page for you.

## Run it

Sunset is plain HTML, CSS and JavaScript with no build step and no packages to install.

- **Windows:** double-click `start.cmd`. It uses Node.js if you have it, and otherwise the PowerShell server that ships with Windows.
- **Mac or Linux:** run `./start.command`, or `node scripts/serve.mjs --open`. Node.js 22 or later is needed.
- Then open http://localhost:5214/ in your browser.

Opening `index.html` straight from the folder won't work, because browsers block the app's modules on `file://`.

To install Sunset on a phone or computer, use your browser's "Install" or "Add to Home screen" option once the app has loaded. After the first visit it works offline.

## What it does

- **Subscriptions:** name, price, currency symbol, billing cycle (weekly, monthly, yearly, or every N days), next renewal date, category, optional free-trial end, cancel page (kept as text only), notes, and a colour.
- **Totals:** monthly and yearly figures for every subscription, totals by category with a donut chart, and a count-up when the numbers change.
- **Timeline:** renewals and trial endings for the next 60 days. A free trial ending within 3 days is flagged.
- **Alerts:** banners for renewals and trial endings within the window you choose (1 to 30 days). With permission, Sunset also sends a notification while it is open. Each alert is announced once.
- **Sunset:** cancels a subscription. It stops counting, moves to History, and shows what it saves per year and what it has saved so far.
- **Found:** a checklist of subscriptions you haven't touched or reviewed in 90 days. Tick the ones you still use, or sunset the rest.
- **Your data:** export everything as JSON (checked again on import) or as CSV for a spreadsheet.

## How the numbers work

Monthly and yearly figures are estimates. They ignore tax, discounts, proration and price changes.

- A monthly plan is 12 charges a year, and a yearly plan is one.
- A weekly plan, or a plan every N days, is counted in days: 365.2425 days a year divided by 7 or by N charges a year.
- The monthly figure is the yearly figure divided by 12.
- Each figure is rounded to the cent once per subscription, so the category totals add up exactly to the total.
- Renewal dates are worked out from the date you enter, not from the previous renewal. A monthly bill anchored on the 31st lands on the 28th or 29th in February and goes back to the 31st in March.

Totals add amounts as entered. Keep to one currency for an exact total.

## Test it

```
npm test              # unit tests (node --test, no packages)
npm run typecheck     # type check of src/ (uses the TypeScript copy that ships with VS Code)
npm run test:browser  # browser tests (Chrome or Edge), at /sunset/ and at the root, with and without motion, then offline
```

Set `CHROME_PATH` to choose the browser for the browser tests.

## Project layout

- `src/core/`: pure logic (money, dates, renewals, totals, schedule, import and export). No DOM.
- `src/ui/`: screens and motion.
- `src/app/`: the app shell, routing and storage.
- `sw.js`: the offline cache. `VERSION` there matches `package.json`.
- `tests/unit/`: unit tests. `tests/browser/`: browser test steps.

## Accessibility and motion

Every control has a label, touch targets are at least 44 pixels, and colours pass WCAG AA contrast (checked by `tests/unit/contrast.test.js`). Light and dark themes follow your device setting, and the header button changes them. With reduced motion turned on in your system, all looping, sparks and count-up animations are off, and every figure shows its final value at once.

## Licence

Copyright (c) 2026 Silverlight DevTech. All rights reserved. See `LICENSE`.
