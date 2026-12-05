/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// A valid import is added to the list, and survives in storage.
(async () => {
  const out = [];
  const check = (name, ok) => out.push({ name, ok: Boolean(ok) });
  const result = await waitFor(() => document.getElementById("import-result")?.textContent?.includes("Imported 1 new") ? document.getElementById("import-result") : null);
  check("a valid import is accepted", result !== null);
  const saved = JSON.parse(localStorage.getItem("sunset.data") ?? "{}");
  check("the imported subscription is saved", saved.subscriptions?.some((s) => s.name === "Imported Radio") === true);
  await drive({ action: "click", selector: '[data-nav="subs"]' });
  const listed = await waitFor(() => [...document.querySelectorAll("h3")].some((h) => h.textContent === "Imported Radio"));
  check("the imported subscription appears in the list", listed !== null);
  return out;
})();
