/**
 * CSI — College Success Index
 * Measures preparedness for the non-academic dimensions of college success.
 *
 * Indicators:
 *   CSI-1: Self-Regulation & Time Management
 *   CSI-2: Goal Orientation & Persistence
 *   CSI-3: Institutional Navigation Ability
 *   CSI-4: Collaborative & Peer Learning Skills
 *   CSI-5: Help-Seeking Behavior
 *
 * Scoring Philosophy:
 *   - LLM provides qualitative level per indicator
 *   - This calculator applies weights deterministically
 *   - Higher = stronger college success readiness
 */

import { weightedAverage, clamp, round } from '../../shared/utilityFunctions.js';

export const CSI_INDICATORS = [
  { key: 'CSI1', label: 'Self-Regulation & Time Management',  weight: 0.25 },
  { key: 'CSI2', label: 'Goal Orientation & Persistence',     weight: 0.20 },
  { key: 'CSI3', label: 'Institutional Navigation Ability',   weight: 0.20 },
  { key: 'CSI4', label: 'Collaborative & Peer Learning',      weight: 0.20 },
  { key: 'CSI5', label: 'Help-Seeking Behavior',              weight: 0.15 },
];

/**
 * Calculate the CSI domain score.
 * @param {object} scores - { CSI1: 0–100, CSI2: 0–100, ... }
 * @returns {{ domainScore: number, breakdown: object[] }}
 */
export function calculateCSI(scores) {
  const items = CSI_INDICATORS.map(ind => ({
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