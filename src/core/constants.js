/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Fixed choices and limits, shared by the app and its tests.

/** Categories, in the order they appear in the form and the donut legend. */
export const CATEGORIES = /** @type {const} */ (["Streaming", "Music", "Software", "Fitness", "News", "Cloud", "Other"]);

/** @typedef {(typeof CATEGORIES)[number]} Category */

/** Segment colour per category. Every legend entry also has its name and amount, so colour never carries meaning alone. */
export const CATEGORY_COLOURS = /** @type {Record<Category, string>} */ ({
  Streaming: "#E0533A",
  Music: "#8E63D6",
  Software: "#2F7FC1",
  Fitness: "#3E9B6A",
  News: "#C98A12",
  Cloud: "#2A9CAB",
  Other: "#7A6A72",
});

/** Colours a subscription can be given. */
export const COLOURS = ["#E0533A", "#F08A24", "#E7B416", "#3E9B6A", "#2A9CAB", "#2F7FC1", "#8E63D6", "#D1578F"];

/** Average Gregorian year, used to turn weekly and every-N-day plans into yearly amounts. */
export const YEAR_DAYS = 365.2425;

export const MAX_SUBSCRIPTIONS = 500;
export const MAX_CYCLE_DAYS = 3650;
export const TIMELINE_DAYS = 60;
/** A free trial ending within this many days is flagged. */
export const TRIAL_FLAG_DAYS = 3;
/** A subscription untouched for this many days shows up in the Found review. */
export const REVIEW_AFTER_DAYS = 90;
/** Alert windows the user can choose from, in days. */
export const ALERT_CHOICES = [1, 3, 7, 14, 30];
export const DEFAULT_ALERT_DAYS = 7;
export const FORMAT_ID = "sunset";
export const FORMAT_VERSION = 1;
export const MAX_IMPORT_CHARS = 2_000_000;
