/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Small DOM helpers. Text is always set as text, never parsed as HTML.
// Styling goes through CSS custom properties, which the page's content
// security policy allows.

/**
 * @typedef {object} Props
 * @property {string} [class]
 * @property {string} [text]
 * @property {Record<string, string>} [attrs]
 * @property {Record<string, (e: Event) => void>} [on]
 * @property {Record<string, string>} [vars] CSS custom properties, such as "--i"
 */

/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {Props | null} [props]
 * @param {...(Node | string | false | null | undefined)} kids
 * @returns {HTMLElementTagNameMap[K]}
 */
export function h(tag, props = null, ...kids) {
  const el = document.createElement(tag);
  if (props) {
    if (props.class) el.className = props.class;
    if (props.text !== undefined) el.textContent = props.text;
    for (const [k, v] of Object.entries(props.attrs ?? {})) el.setAttribute(k, v);
    for (const [k, fn] of Object.entries(props.on ?? {})) el.addEventListener(k, fn);
    for (const [k, v] of Object.entries(props.vars ?? {})) el.style.setProperty(k, v);
  }
  for (const kid of kids) {
    if (kid === false || kid === null || kid === undefined) continue;
    el.append(kid);
  }
  return el;
}

/** @param {Element} el */
export function clear(el) {
  el.replaceChildren();
}

/**
 * An element that is announced to screen readers when it changes.
 * @param {string} text
 */
export function announce(text) {
  const region = document.getElementById("status");
  if (!region) return;
  region.textContent = "";
  // A frame's pause makes screen readers announce the same text again.
  requestAnimationFrame(() => {
    region.textContent = text;
  });
}
