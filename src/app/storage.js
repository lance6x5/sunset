/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The browser's localStorage, wrapped so a blocked or full store becomes a
// message on screen rather than a crash.

export const DATA_KEY = "sunset.data";
export const BACKUP_KEY = "sunset.data.backup";
export const THEME_KEY = "sunset.theme";

/** @param {string} key @returns {string | null} null when missing or blocked */
export function readText(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** @param {string} key @param {string} value @returns {boolean} false when the store is full or blocked */
export function writeText(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
