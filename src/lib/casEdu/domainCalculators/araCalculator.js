/**
 * ARA — Academic Readiness Assessment
 * Measures how prepared a student is for academic work at the college/research level.
 *
 * Indicators:
 *   ARA-1: Prior Academic Performance (GPA proxy / transcript signals)
 *   ARA-2: Reading & Comprehension Level
 *   ARA-3: Writing Proficiency
 *   ARA-4: Quantitative Reasoning
 *   ARA-5: Critical Thinking Disposition
 *
 * Scoring Philosophy:
 *   - LLM provides qualitative level per indicator (see READINESS_LEVEL severity map)
 *   - This calculator applies weights and produces a 0–100 domain score
 *   - Higher = more academically ready
 */

import { weightedAverage, clamp, round } from '../../shared/utilityFunctions.js';

export const ARA_INDICATORS = [
  { key: 'ARA1', label: 'Prior Academic Performance',   weight: 0.25 },
  { key: 'ARA2', label: 'Reading & Comprehension',      weight: 0.20 },
  { key: 'ARA3', label: 'Writing Proficiency',          weight: 0.20 },
  { key: 'ARA4', label: 'Quantitative Reasoning',       weight: 0.20 },
  { key: 'ARA5', label: 'Critical Thinking Disposition', weight: 0.15 },
];

/**
 * Calculate the ARA domain score.
 * @param {object} scores - { ARA1: 0–100, ARA2: 0–100, ... }
 * @returns {{ domainScore: number, breakdown: object[] }}
 */
export function calculateARA(scores) {
  const items = ARA_INDICATORS.map(ind => ({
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