/* Sunset · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Free trials: how many days are left, and whether to flag the trial.

import { TRIAL_FLAG_DAYS } from "./constants.js";
import { daysBetween } from "./dates.js";

/** @typedef {"none" | "running" | "ending" | "ended"} TrialState */
/** @typedef {{ state: TrialState, daysLeft: number | null }} TrialInfo */

/**
 * "ending" means the trial stops within TRIAL_FLAG_DAYS days, including today.
 * @param {string | null} trialEnd @param {string} today
 * @returns {TrialInfo}
 */
export function trialInfo(trialEnd, today) {
  if (!trialEnd) return { state: "none", daysLeft: null };
  const daysLeft = daysBetween(today, trialEnd);
  if (daysLeft < 0) return { state: "ended", daysLeft };
  if (daysLeft <= TRIAL_FLAG_DAYS) return { state: "ending", daysLeft };
  return { state: "running", daysLeft };
}
