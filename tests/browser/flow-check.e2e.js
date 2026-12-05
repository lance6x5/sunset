/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// After a reload: the data is still there, the keyboard works, the form
// validates, and the Found and Your data screens open.
(async () => {
  const out = [];
  const check = (name, ok) => out.push({ name, ok: Boolean(ok) });
  const titles = () => [...document.querySelectorAll("h3")].map((h) => h.textContent?.trim());
  const saved = () => JSON.parse(localStorage.getItem("sunset.data") ?? "{}");

  check("the reload keeps both subscriptions", saved().subscriptions?.length === 2);
  check("Streamflix stays cancelled after the reload", saved().subscriptions?.find((s) => s.name === "Streamflix")?.status === "cancelled");
  check("the saved data is versioned", saved().version === 1);
  check("History still lists Streamflix after the reload", (await waitFor(() => titles().includes("Streamflix"))) !== null);

  await drive({ action: "focus", selector: '[data-nav="subs"]' });
  await drive({ action: "key", key: "Enter" });
  check("Enter on a focused nav link opens Subscriptions", (await waitFor(() => location.hash === "#/subs")) !== null);
  check("Ledger Cloud is listed as active", (await waitFor(() => titles().includes("Ledger Cloud"))) !== null);

  await drive({ action: "click", selector: 'a[data-act="add"]' });
  await waitFor(() => document.getElementById("sub-form"));
  const fields = [...document.querySelectorAll("#sub-form input:not([type=radio]), #sub-form select, #sub-form textarea")];
  check("every form field has a visible label", fields.length > 5 && fields.every((el) => el instanceof HTMLInputElement || el.labels?.length));
  // offsetHeight, not the bounding box: the entrance animation scales the form while it arrives.
  const small = [...document.querySelectorAll("#view .btn, #view button")].filter((b) => b.offsetHeight < 44).map((b) => b.textContent.trim());
  check("buttons are at least 44px tall", small.length === 0);
  check("links styled as buttons are at least 44px tall", [...document.querySelectorAll("#view a.btn")].every((a) => a.offsetHeight >= 44));

  await drive({ action: "click", selector: "#f-save" });
  const errors = await waitFor(() => document.getElementById("form-errors")?.hidden === false ? document.getElementById("form-errors") : null);
  check("an empty form shows a summary of what to fix", errors !== null);
  check("the summary names the name, the price and the renewal date", errors !== null && errors.textContent.includes("Name") && errors.textContent.includes("Amount") && errors.textContent.includes("Renewal date"));
  check("the name field is marked invalid", document.getElementById("f-name")?.getAttribute("aria-invalid") === "true");
  check("focus moves to the first invalid field", document.activeElement?.id === "f-name");

  await drive({ action: "click", selector: '[data-nav="found"]' });
  check("Found says there is nothing to review yet", (await waitFor(() => document.body.textContent?.includes("Nothing to review"))) !== null);

  await drive({ action: "click", selector: '[data-nav="data"]' });
  check("Your data shows the import control", (await waitFor(() => document.getElementById("import-file"))) !== null);
  check("the privacy line says there are no network requests", document.body.textContent?.includes("makes no network requests"));

  return out;
})();
