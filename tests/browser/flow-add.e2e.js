/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// Adds two subscriptions with pointer and keyboard, checks the totals, the
// timeline and the donut, then sunsets one and checks the burst and History.
(async () => {
  const out = [];
  const check = (name, ok) => out.push({ name, ok: Boolean(ok) });
  const h1 = () => document.querySelector("h1")?.textContent?.trim();
  const titles = () => [...document.querySelectorAll("h3")].map((h) => h.textContent?.trim());
  const text = (sel) => document.querySelector(sel)?.textContent?.trim() ?? "";

  check("opens on the Overview", (await waitFor(() => h1() === "Overview")) !== null);
  check("the page is titled Overview · Sunset", document.title === "Overview · Sunset");
  check("the empty state invites the first subscription", !!document.querySelector('a[href="#/edit/new"]'));
  check("the startup message is gone", !document.getElementById("boot-error"));

  await drive({ action: "click", selector: '[data-nav="subs"]' });
  check("a pointer click on the nav opens Subscriptions", (await waitFor(() => location.hash === "#/subs")) !== null);

  await drive({ action: "click", selector: 'a[data-act="add"]' });
  check("Add opens the form", (await waitFor(() => document.getElementById("f-name"))) !== null);
  await drive({ action: "type", selector: "#f-name", text: "Streamflix" });
  await drive({ action: "type", selector: "#f-amount", text: "15.99" });
  await drive({ action: "choose", selector: "#f-cycle", value: "monthly" });
  await drive({ action: "choose", selector: "#f-renewal", value: isoDaysFromToday(27) });
  await drive({ action: "choose", selector: "#f-category", value: "Streaming" });
  await drive({ action: "click", selector: "#f-save" });
  check("saving returns to the list", (await waitFor(() => location.hash === "#/subs" && titles().includes("Streamflix"))) !== null);
  check("the list announces the save", (await waitFor(() => document.getElementById("status")?.textContent === "Saved Streamflix.")) !== null);

  await drive({ action: "click", selector: 'a[data-act="add"]' });
  await waitFor(() => document.getElementById("f-name"));
  await drive({ action: "type", selector: "#f-name", text: "Ledger Cloud" });
  await drive({ action: "type", selector: "#f-amount", text: "120" });
  await drive({ action: "choose", selector: "#f-cycle", value: "yearly" });
  await drive({ action: "choose", selector: "#f-category", value: "Cloud" });
  await drive({ action: "choose", selector: "#f-renewal", value: isoDaysFromToday(300) });
  await drive({ action: "choose", selector: "#f-trial", value: isoDaysFromToday(2) });
  await drive({ action: "type", selector: "#f-cancel-url", text: "https://ledger.example/cancel" });
  // Enter in a text field submits the form from the keyboard.
  await drive({ action: "key", key: "Enter" });
  check("Enter on the keyboard saves the form", (await waitFor(() => titles().length === 2 && titles().includes("Ledger Cloud"))) !== null);

  await drive({ action: "click", selector: '[data-nav="overview"]' });
  check("the monthly total counts up to $25.99", (await waitFor(() => text('[data-total="monthly"]') === "$25.99", 5000)) !== null);
  check("the yearly total is $311.88", (await waitFor(() => text('[data-total="yearly"]') === "$311.88", 3000)) !== null);
  check("the donut draws one segment per category", (await waitFor(() => document.querySelectorAll(".donut-seg").length === 2)) !== null);
  check("the legend gives each category's amount and share in words", [...document.querySelectorAll(".legend li")].some((li) => li.textContent?.includes("$15.99 · 62%")));
  check("a trial ending in 2 days is flagged in the timeline", document.querySelectorAll(".tl-item.flagged").length === 1);
  check("the flag says to cancel before the charge", text(".tl-item.flagged").includes("Cancel before you're charged"));
  check("Streamflix renewal sits in the next 60 days", [...document.querySelectorAll(".tl-name")].some((el) => el.textContent === "Streamflix"));

  await drive({ action: "click", selector: '[data-nav="subs"]' });
  await waitFor(() => location.hash === "#/subs");
  // The run sets the motion preference: with motion, the animation plays; with reduced motion, it's skipped.
  const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  await drive({ action: "click", selector: 'button[aria-label="Sunset Streamflix"]' });
  if (motion) {
    check("Sunset starts the sunset-gradient animation", (await waitFor(() => document.querySelector(".sunsetting"))) !== null);
    check("a drop of more than 10% bursts into sparks", (await waitFor(() => document.querySelector(".spark"), 4000)) !== null);
  } else {
    check("with reduced motion there is no sparks animation", document.querySelector(".spark") === null);
  }
  check("the list drops Streamflix once sunset", (await waitFor(() => titles().length === 1 && titles()[0] === "Ledger Cloud", 3000)) !== null);

  await drive({ action: "click", selector: '[data-nav="overview"]' });
  check("the monthly total falls to $10.00", (await waitFor(() => text('[data-total="monthly"]') === "$10.00", 5000)) !== null);

  await drive({ action: "click", selector: '[data-nav="history"]' });
  check("History lists Streamflix", (await waitFor(() => titles().includes("Streamflix"))) !== null);
  check("History shows its yearly saving", (await waitFor(() => document.body.textContent?.includes("Saves $191.88 a year"))) !== null);

  return out;
})();
