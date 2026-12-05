/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Motion: count-ups, celebration bursts and the soft chime. Each one is
// skipped (or shown at its final state) when the user asks for reduced motion.

const reduceQuery = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;

/** Whether the user has asked the system to reduce motion. */
export function reducedMotion() {
  return reduceQuery ? reduceQuery.matches : false;
}

/** @type {Map<string, number>} */
const shown = new Map();
/** @type {Map<string, number>} */
const frames = new Map();

/**
 * Counts an element's text from the value it last showed up to `target`.
 * The first time, it counts up from zero.
 * @param {HTMLElement} el
 * @param {string} key identifies the figure, so it counts from where it was
 * @param {number} target
 * @param {(value: number) => string} format
 */
export function countUp(el, key, target, format) {
  const from = shown.get(key) ?? 0;
  shown.set(key, target);
  const old = frames.get(key);
  if (old !== undefined) cancelAnimationFrame(old);
  if (reducedMotion() || from === target) {
    el.textContent = format(target);
    return;
  }
  const started = performance.now();
  const duration = 900;
  /** @param {number} now */
  const step = (now) => {
    const t = Math.min(1, (now - started) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = format(Math.round(from + (target - from) * eased));
    if (t < 1) frames.set(key, requestAnimationFrame(step));
    else frames.delete(key);
  };
  frames.set(key, requestAnimationFrame(step));
}

const SPARK_COLOURS = ["#FF9A5A", "#F2557A", "#FFC36B", "#B06AD9", "#FFE2A8"];

/**
 * A short burst of sparks from the middle of the screen. Does nothing with reduced motion.
 * @param {HTMLElement} layer
 */
export function burst(layer) {
  if (reducedMotion()) return;
  layer.replaceChildren();
  for (let i = 0; i < 28; i++) {
    const spark = document.createElement("span");
    spark.className = "spark";
    const angle = (Math.PI * 2 * i) / 28 + Math.random() * 0.3;
    const dist = 90 + Math.random() * 140;
    spark.style.setProperty("--dx", `${Math.round(Math.cos(angle) * dist)}px`);
    spark.style.setProperty("--dy", `${Math.round(Math.sin(angle) * dist)}px`);
    spark.style.setProperty("--c", SPARK_COLOURS[i % SPARK_COLOURS.length]);
    spark.style.setProperty("--delay", `${Math.round(Math.random() * 120)}ms`);
    layer.append(spark);
  }
  setTimeout(() => layer.replaceChildren(), 1600);
}

/** @type {AudioContext | null} */
let audio = null;

/**
 * A soft two-note chime. Only called on a user's tap, so browsers allow the audio.
 */
export function chime() {
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    const now = ctx.currentTime;
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.6);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.65);
    });
  } catch {
    // No audio on this device: the burst still plays.
  }
}
