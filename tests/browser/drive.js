/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// Helpers the browser test steps use. The runner evaluates this before each
// step. It is idempotent, so a page that already has it is left alone.
(() => {
  if (window.drive) return;
  let seq = 0;
  /** @type {Map<number, { resolve: (v: unknown) => void, reject: (e: Error) => void }>} */
  const pending = new Map();

  // The runner answers each request once it has sent the real input.
  window.__sunsetDone = (id, error) => {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    if (error) p.reject(new Error(error));
    else p.resolve(true);
  };

  /** @param {{ action: string, selector?: string, text?: string, key?: string, value?: string }} cmd */
  window.drive = (cmd) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      /** @type {any} */ (window).sunsetDrive(JSON.stringify({ ...cmd, id }));
    });

  /**
   * Polls until fn returns something truthy. Resolves to that value, or null on timeout.
   * @param {() => unknown} fn @param {number} [ms]
   */
  window.waitFor = async (fn, ms = 4000) => {
    const end = Date.now() + ms;
    for (;;) {
      try {
        const v = fn();
        if (v) return v;
      } catch {
        // Not there yet.
      }
      if (Date.now() > end) return null;
      await new Promise((r) => setTimeout(r, 40));
    }
  };

  /** The date n days from today on this computer, as YYYY-MM-DD. @param {number} n */
  window.isoDaysFromToday = (n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
})();
