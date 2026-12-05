/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// An animated donut chart. Each segment grows from nothing to its share,
// starting at 12 o'clock. The ring uses pathLength 100 so shares are percentages.

import { reducedMotion } from "./motion.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const RADIUS = 15.9155;

/**
 * @typedef {object} DonutPart
 * @property {string} colour
 * @property {number} share a fraction from 0 to 1
 */

/**
 * @param {DonutPart[]} parts
 * @param {string} label accessible summary of the chart
 * @returns {SVGSVGElement}
 */
export function donut(parts, label) {
  const svg = /** @type {SVGSVGElement} */ (document.createElementNS(SVG_NS, "svg"));
  svg.setAttribute("viewBox", "0 0 42 42");
  svg.setAttribute("class", "donut");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", label);

  const track = document.createElementNS(SVG_NS, "circle");
  track.setAttribute("cx", "21");
  track.setAttribute("cy", "21");
  track.setAttribute("r", String(RADIUS));
  track.setAttribute("class", "donut-track");
  svg.append(track);

  let cumulative = 0;
  /** @type {{ circle: SVGCircleElement, share: number }[]} */
  const drawn = [];
  for (const part of parts) {
    if (part.share <= 0) continue;
    const circle = /** @type {SVGCircleElement} */ (document.createElementNS(SVG_NS, "circle"));
    circle.setAttribute("cx", "21");
    circle.setAttribute("cy", "21");
    circle.setAttribute("r", String(RADIUS));
    circle.setAttribute("pathLength", "100");
    circle.setAttribute("class", "donut-seg");
    circle.setAttribute("stroke", part.colour);
    circle.setAttribute("stroke-dasharray", "0 100");
    circle.setAttribute("stroke-dashoffset", String(-cumulative));
    svg.append(circle);
    drawn.push({ circle, share: part.share * 100 });
    cumulative += part.share * 100;
  }

  if (reducedMotion()) {
    for (const { circle, share } of drawn) circle.setAttribute("stroke-dasharray", `${share} 100`);
  } else {
    // Next frame, so the browser sees the starting state and animates to the end.
    requestAnimationFrame(() => {
      for (const { circle, share } of drawn) circle.setAttribute("stroke-dasharray", `${share} 100`);
    });
  }
  return svg;
}
