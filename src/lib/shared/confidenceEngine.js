/**
 * SHARED CONFIDENCE ENGINE
 * Calculates a confidence score (0–100) for any scoring result
 * based on data completeness, source quality, and indicator coverage.
 * Used by both CAS and CASEdu.
 */

import { clamp, round } from './utilityFunctions.js';

/**
 * Calculate confidence for a domain score.
 * @param {object} params
 * @param {number} params.indicatorCount - How many indicators were scored
 * @param {number} params.totalIndicators - Total possible indicators in the domain
 * @param {boolean} params.hasCrawlerData - Whether crawler data was available
 * @param {boolean} params.hasSignals - Whether detected signals were available
 * @param {boolean} params.hasEvidence - Whether uploaded evidence files were present
 * @param {boolean} params.hasNarrative - Whether LLM narrative was generated
 * @returns {{ score: number, factors: object }}
 */
export function calculateConfidence({
  indicatorCount = 0,
  totalIndicators = 1,
  hasCrawlerData = false,
  hasSignals = false,
  hasEvidence = false,
  hasNarrative = false,
}) {
  // Coverage: proportion of indicators scored (0–40 pts)
  const coverageScore = (indicatorCount / totalIndicators) * 40;

  // Data richness (0–40 pts): each data source adds points
  let dataScore = 0;
  if (hasCrawlerData) dataScore += 15;
  if (hasSignals)     dataScore += 10;
  if (hasEvidence)    dataScore += 10;
  if (hasNarrative)   dataScore += 5;

  // Baseline floor of 20 pts — even manual scores have some confidence
  const baseline = 20;

  const raw = baseline + coverageScore + dataScore;
  const score = clamp(round(raw, 1), 0, 100);

  return {
    score,
    factors: {
      coverage: round(coverageScore, 1),
      dataRichness: round(dataScore, 1),
      baseline,
    },
  };
}

/**
 * Aggregate domain-level confidence scores into a composite confidence.
 * @param {number[]} domainConfidences - Array of domain confidence scores (0–100)
 * @returns {number}
 */
export function aggregateConfidence(domainConfidences) {
  if (!domainConfidences.length) return 0;
  const avg = domainConfidences.reduce((s, c) => s + c, 0) / domainConfidences.length;
  return round(clamp(avg, 0, 100), 1);
}