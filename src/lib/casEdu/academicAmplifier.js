/**
 * CASEDU ACADEMIC AMPLIFIER
 * Applies domain-specific amplification adjustments to the composite score.
 *
 * The Academic Amplifier is the CASEdu equivalent of CAS's normalization offset.
 * It adjusts the raw composite score based on:
 *   1. Domain floor penalties (critical domains pull the composite down)
 *   2. Readiness ceiling bonuses (exceptional domain performance lifts composite)
 *   3. Stability check (high variance across domains dampens composite confidence)
 *
 * This is the ONLY place amplification math runs. It is called by calculateCASEdu.js.
 */

import { clamp, round } from '../shared/utilityFunctions.js';

/**
 * Apply academic amplification adjustments.
 * @param {number} rawComposite - Weighted average of domain scores (0–100)
 * @param {{ ARA: number, RCS: number, CSI: number, SDS: number }} domainScores
 * @returns {{ amplifiedScore: number, adjustments: object }}
 */
export function applyAcademicAmplifier(rawComposite, domainScores) {
  const scores = Object.values(domainScores);
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const variance = scores.reduce((s, v) => s + Math.pow(v - rawComposite, 2), 0) / scores.length;
  const stdDev = Math.sqrt(variance);

  let adjustment = 0;
  const adjustments = {};

  // Floor penalty: if any domain is below 30, pull composite down
  if (min < 30) {
    const penalty = round((30 - min) * 0.15, 2);
    adjustment -= penalty;
    adjustments.floorPenalty = -penalty;
  }

  // Ceiling bonus: if ALL domains are above 75, add a small bonus
  if (min >= 75) {
    const bonus = round(Math.min((min - 75) * 0.10, 5), 2);
    adjustment += bonus;
    adjustments.ceilingBonus = bonus;
  }

  // Stability dampener: high cross-domain variance reduces reliability
  if (stdDev > 20) {
    const dampener = round((stdDev - 20) * 0.05, 2);
    adjustment -= dampener;
    adjustments.stabilityDampener = -dampener;
  }

  adjustments.rawComposite = round(rawComposite, 2);
  adjustments.totalAdjustment = round(adjustment, 2);

  const amplifiedScore = round(clamp(rawComposite + adjustment, 0, 100), 2);

  return { amplifiedScore, adjustments };
}