/**
 * RCS — Research Competency Score
 * Measures a student's ability to execute and engage with the research process.
 *
 * Indicators (equal weight — simple mean):
 *   RCS1: Research Design      — ability to formulate research questions and methodological plans
 *   RCS2: Literature Review    — ability to locate, synthesize, and situate prior scholarship
 *   RCS3: Source Evaluation    — ability to assess the credibility, bias, and relevance of sources
 *   RCS4: Citation Mastery     — accurate and consistent use of citation standards (APA, MLA, Chicago, etc.)
 *   RCS5: Evidence Integration — ability to weave evidence into arguments with proper attribution
 *
 * Formula:
 *   RCS = (RCS1 + RCS2 + RCS3 + RCS4 + RCS5) / 5
 *
 * Higher score = stronger research competency.
 *
 * Domain boundary:
 *   RCS = Research Skills (execution)
 *   ARA = Academic Preparation (foundational competencies)
 *   Do not conflate.
 */

import { clamp, round } from '../../shared/utilityFunctions.js';

export const RCS_INDICATORS = [
  { key: 'RCS1', label: 'Research Design',      weight: 0.20, description: 'Ability to formulate research questions and methodological plans' },
  { key: 'RCS2', label: 'Literature Review',    weight: 0.20, description: 'Ability to locate, synthesize, and situate prior scholarship' },
  { key: 'RCS3', label: 'Source Evaluation',    weight: 0.20, description: 'Ability to assess the credibility, bias, and relevance of sources' },
  { key: 'RCS4', label: 'Citation Mastery',     weight: 0.20, description: 'Accurate and consistent use of citation standards' },
  { key: 'RCS5', label: 'Evidence Integration', weight: 0.20, description: 'Ability to weave evidence into arguments with proper attribution' },
];

/**
 * Calculate the RCS domain score.
 * @param {object} scores - { RCS1: 0–100, RCS2: 0–100, RCS3: 0–100, RCS4: 0–100, RCS5: 0–100 }
 * @returns {{ domainScore: number, breakdown: object[] }}
 */
export function calculateRCS(scores) {
  const items = RCS_INDICATORS.map(ind => ({
    key: ind.key,
    label: ind.label,
    weight: ind.weight,
    description: ind.description,
    score: clamp(scores[ind.key] ?? 50, 0, 100),
  }));

  // Equal-weight simple mean: (RCS1 + RCS2 + RCS3 + RCS4 + RCS5) / 5
  const domainScore = round(
    items.reduce((sum, i) => sum + i.score, 0) / items.length,
    2
  );

  return { domainScore, breakdown: items };
}