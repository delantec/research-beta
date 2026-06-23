/**
 * SDS — Scholarly Development Score
 * Measures a student's trajectory and investment in scholarly identity and growth.
 *
 * Indicators:
 *   SDS-1: Intellectual Curiosity & Engagement
 *   SDS-2: Academic Identity Formation
 *   SDS-3: Disciplinary Knowledge Foundation
 *   SDS-4: Professional & Scholarly Communication
 *   SDS-5: Ethical Reasoning in Scholarly Contexts
 *
 * Scoring Philosophy:
 *   - LLM provides qualitative level per indicator
 *   - This calculator applies weights deterministically
 *   - Higher = stronger scholarly development
 */

import { weightedAverage, clamp, round } from '../../shared/utilityFunctions.js';

export const SDS_INDICATORS = [
  { key: 'SDS1', label: 'Intellectual Curiosity & Engagement',        weight: 0.20 },
  { key: 'SDS2', label: 'Academic Identity Formation',                weight: 0.20 },
  { key: 'SDS3', label: 'Disciplinary Knowledge Foundation',          weight: 0.25 },
  { key: 'SDS4', label: 'Professional & Scholarly Communication',     weight: 0.20 },
  { key: 'SDS5', label: 'Ethical Reasoning in Scholarly Contexts',    weight: 0.15 },
];

/**
 * Calculate the SDS domain score.
 * @param {object} scores - { SDS1: 0–100, SDS2: 0–100, ... }
 * @returns {{ domainScore: number, breakdown: object[] }}
 */
export function calculateSDS(scores) {
  const items = SDS_INDICATORS.map(ind => ({
    key: ind.key,
    label: ind.label,
    weight: ind.weight,
    value: clamp(scores[ind.key] ?? 50, 0, 100),
  }));

  const domainScore = round(clamp(weightedAverage(items), 0, 100), 2);

  return {
    domainScore,
    breakdown: items.map(i => ({ ...i, score: i.value })),
  };
}