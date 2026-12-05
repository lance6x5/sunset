/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// With the server stopped, the app still opens from the device and keeps its data.
(async () => {
  const out = [];
  const check = (name, ok) => out.push({ name, ok: Boolean(ok) });
  const titles = () => [...document.querySelectorAll("h3")].map((h) => h.textContent?.trim());
  const shown = await waitFor(() => document.getElementById("page-title") || document.querySelector("h1"));
  check("the app opens with no server", shown !== null);
  check("the saved subscriptions are still there", (await waitFor(() => titles().includes("Ledger Cloud") && titles().includes("Imported Radio"))) !== null);
  return out;
})();
