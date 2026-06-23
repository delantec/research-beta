/**
 * CASEDU READINESS ENGINE
 * Orchestrates domain scores → CASEdu Composite Score.
 *
 * Pipeline:
 *   Domain Scores (ARA, RCS, CSI, SDS)
 *     → Weighted Composite
 *     → Academic Amplifier
 *     → CASEdu Composite Score
 *
 * Domain weights (sum to 1.0):
 *   ARA — 0.30 (foundational academic readiness)
 *   RCS — 0.25 (research competency is core to CASEdu)
 *   CSI — 0.25 (college success behaviors)
 *   SDS — 0.20 (scholarly development trajectory)
 */

import { weightedAverage, clamp, round } from '../shared/utilityFunctions.js';
import { applyAcademicAmplifier } from './academicAmplifier.js';

const DOMAIN_WEIGHTS = {
  ARA: 0.30,
  RCS: 0.25,
  CSI: 0.25,
  SDS: 0.20,
};

/**
 * Compute the CASEdu Composite Score from domain scores.
 * @param {{ ARA: number, RCS: number, CSI: number, SDS: number }} domainScores
 * @returns {{ compositeScore: number, rawComposite: number, amplifierAdjustments: object, domainWeights: object }}
 */
export function computeComposite(domainScores) {
  const items = Object.entries(DOMAIN_WEIGHTS).map(([domain, weight]) => ({
    value: clamp(domainScores[domain] ?? 50, 0, 100),
    weight,
  }));

  const rawComposite = round(weightedAverage(items), 2);

  const { amplifiedScore, adjustments } = applyAcademicAmplifier(rawComposite, domainScores);

  return {
    compositeScore: amplifiedScore,
    rawComposite,
    amplifierAdjustments: adjustments,
    domainWeights: DOMAIN_WEIGHTS,
  };
}