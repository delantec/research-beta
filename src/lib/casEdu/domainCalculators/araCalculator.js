/**
 * ARA — Academic Readiness Assessment
 * Measures a student's preparedness for college-level academic work.
 *
 * Indicators (equal weight — simple mean):
 *   ARA1: Academic Writing       — quality and structure of written academic work
 *   ARA2: Critical Reading       — ability to read, interpret, and interrogate academic texts
 *   ARA3: Research Literacy      — familiarity with research processes and academic discourse
 *   ARA4: Information Evaluation — ability to assess source credibility and relevance
 *   ARA5: Analytical Thinking    — capacity to reason, compare, and draw evidence-based conclusions
 *
 * Formula:
 *   ARA = (ARA1 + ARA2 + ARA3 + ARA4 + ARA5) / 5
 *
 * Higher score = greater academic readiness.
 */

import { clamp, round } from '../../shared/utilityFunctions.js';

export const ARA_INDICATORS = [
  { key: 'ARA1', label: 'Academic Writing',    weight: 0.20, description: 'Quality and structure of written academic work' },
  { key: 'ARA2', label: 'Critical Reading',    weight: 0.20, description: 'Ability to read, interpret, and interrogate academic texts' },
  { key: 'ARA3', label: 'Research Literacy',   weight: 0.20, description: 'Familiarity with research processes and academic discourse' },
  { key: 'ARA4', label: 'Information Evaluation', weight: 0.20, description: 'Ability to assess source credibility and relevance' },
  { key: 'ARA5', label: 'Analytical Thinking', weight: 0.20, description: 'Capacity to reason, compare, and draw evidence-based conclusions' },
];

/**
 * Calculate the ARA domain score.
 * @param {object} scores - { ARA1: 0–100, ARA2: 0–100, ARA3: 0–100, ARA4: 0–100, ARA5: 0–100 }
 * @returns {{ domainScore: number, breakdown: object[] }}
 */
export function calculateARA(scores) {
  const items = ARA_INDICATORS.map(ind => ({
    key: ind.key,
    label: ind.label,
    weight: ind.weight,
    description: ind.description,
    score: clamp(scores[ind.key] ?? 50, 0, 100),
  }));

  // Equal-weight simple mean: (ARA1 + ARA2 + ARA3 + ARA4 + ARA5) / 5
  const domainScore = round(
    items.reduce((sum, i) => sum + i.score, 0) / items.length,
    2
  );

  return { domainScore, breakdown: items };
}