/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// Service worker: works offline after the first visit. Hand-written, no build step.
// - The app shell is cached on install. Requests are network-first, so a running
//   local server always wins, with the cache as the offline fallback.
// - Only same-origin GET requests are handled. Nothing else leaves the device.

/* eslint-env serviceworker */

// Bump when the app's files change, so old caches are dropped on activate.
const VERSION = "0.1.0";
const CACHE = `sunset-shell-${VERSION}`;

// PRECACHE-START (tests/unit/app-files.test.js checks this list matches the files on disk)
const PRECACHE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icons/icon.svg",
  "src/ui/styles.css",
  "src/app/main.js",
  "src/app/storage.js",
  "src/core/constants.js",
  "src/core/cycle.js",
  "src/core/dates.js",
  "src/core/money.js",
  "src/core/renewal.js",
  "src/core/schedule.js",
  "src/core/state.js",
  "src/core/subscriptions.js",
  "src/core/totals.js",
  "src/core/transfer.js",
  "src/core/trial.js",
  "src/ui/dom.js",
  "src/ui/donut.js",
  "src/ui/format.js",
  "src/ui/motion.js",
  "src/ui/views.js",
];
// PRECACHE-END

const scopeUrl = new URL(self.registration.scope);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((p) => new Request(new URL(p, scopeUrl), { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("sunset-shell-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== scopeUrl.origin || !url.href.startsWith(scopeUrl.href)) return;
  event.respondWith(networkFirst(req));
});

/** @param {Request} req */
async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const key = cacheKey(req);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(key, res.clone());
    return res;
  } catch {
    const hit = await cache.match(key);
    if (hit) return hit;
    const shell = await cache.match(new URL("index.html", scopeUrl).href);
    if (req.mode === "navigate" && shell) return shell;
    return new Response("Offline, and this page isn't saved on the device yet.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

/** The address without the query string, so ?debug=1 shares the cache entry. @param {Request} req */
function cacheKey(req) {
  const url = new URL(req.url);
  url.search = "";
  url.hash = "";
  return url.href;
}
