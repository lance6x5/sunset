/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// Before the server is stopped: the service worker must be in control of the page.
(async () => {
  const out = [];
  let controlled = false;
  for (let i = 0; i < 100 && !controlled; i++) {
    controlled = Boolean(navigator.serviceWorker?.controller);
    if (!controlled) await new Promise((r) => setTimeout(r, 80));
  }
  out.push({ name: "a service worker controls the page", ok: controlled });
  return out;
})();
