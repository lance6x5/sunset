/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// A damaged import is refused, the message says which entry is wrong, and nothing changes.
(async () => {
  const out = [];
  const check = (name, ok) => out.push({ name, ok: Boolean(ok) });
  const result = await waitFor(() => document.getElementById("import-result")?.textContent?.includes("Nothing was changed") ? document.getElementById("import-result") : null);
  check("a damaged import is refused with a message", result !== null);
  check("the message names the entry that is wrong", result !== null && result.textContent.includes("Subscription 1"));
  const saved = JSON.parse(localStorage.getItem("sunset.data") ?? "{}");
  check("the refused import changes nothing", saved.subscriptions?.length === 2);
  return out;
})();
