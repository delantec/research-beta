/**
 * RCS — Research Competency Score
 * Measures a student's ability to engage with scholarly research processes.
 *
 * Indicators:
 *   RCS-1: Source Evaluation & Information Literacy
 *   RCS-2: Research Methodology Understanding
 *   RCS-3: Citation & Attribution Practices
 *   RCS-4: Data Interpretation Ability
 *   RCS-5: Synthesis & Argumentation
 *
 * Scoring Philosophy:
 *   - LLM provides qualitative level per indicator
 *   - This calculator applies weights deterministically
 *   - Higher = more research-competent
 */

import { weightedAverage, clamp, round } from '../../shared/utilityFunctions.js';

export const RCS_INDICATORS = [
  { key: 'RCS1', label: 'Source Evaluation & Information Literacy', weight: 0.25 },
  { key: 'RCS2', label: 'Research Methodology Understanding',        weight: 0.20 },
  { key: 'RCS3', label: 'Citation & Attribution Practices',         weight: 0.20 },
  { key: 'RCS4', label: 'Data Interpretation Ability',             weight: 0.20 },
  { key: 'RCS5', label: 'Synthesis & Argumentation',               weight: 0.15 },
];

/**
 * Calculate the RCS domain score.
 * @param {object} scores - { RCS1: 0–100, RCS2: 0–100, ... }
 * @returns {{ domainScore: number, breakdown: object[] }}
 */
export function calculateRCS(scores) {
  const items = RCS_INDICATORS.map(ind => ({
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