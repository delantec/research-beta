/**
 * SHARED EXPLAINABILITY ENGINE
 * Generates human-readable explanations for scoring results.
 * Deterministic — no LLM calls. Uses score values and narratives
 * already extracted by the LLM evidence layer.
 * Used by both CAS and CASEdu.
 */

import { round } from './utilityFunctions.js';

/**
 * Generate a factor breakdown for display.
 * @param {Array<{ key: string, label: string, score: number, weight: number, narrative?: string }>} factors
 * @returns {Array<{ key, label, score, weight, contribution, narrative, flag }>}
 */
export function explainFactors(factors) {
  const totalWeight = factors.reduce((s, f) => s + f.weight, 0);
  return factors.map(f => {
    const contribution = totalWeight > 0 ? round((f.weight / totalWeight) * f.score, 2) : 0;
    return {
      key: f.key,
      label: f.label,
      score: round(f.score, 2),
      weight: f.weight,
      contribution,
      narrative: f.narrative || null,
      flag: f.score < 35 ? 'critical' : f.score < 55 ? 'warning' : 'ok',
    };
  });
}

/**
 * Generate a plain-language summary of the composite result.
 * @param {object} params
 * @param {string} params.systemName
 * @param {number} params.compositeScore
 * @param {string} params.classification
 * @param {Array} params.domainBreakdown
 * @param {number} params.confidence
 * @param {string} params.framework - 'CAS' | 'CASEdu'
 * @returns {string}
 */
export function generateSummaryText({ systemName, compositeScore, classification, domainBreakdown, confidence, framework }) {
  const lowestDomain = [...domainBreakdown].sort((a, b) => a.score - b.score)[0];
  const highestDomain = [...domainBreakdown].sort((a, b) => b.score - a.score)[0];
  const confLabel = confidence >= 75 ? 'high' : confidence >= 50 ? 'moderate' : 'low';

  return `${systemName} received a ${framework} Composite Score of ${round(compositeScore, 2)} out of 100, ` +
    `resulting in a classification of "${classification}". ` +
    `Assessment confidence is ${confLabel} (${confidence}/100). ` +
    `The lowest-performing domain is ${lowestDomain?.label} (${round(lowestDomain?.score, 2)}), ` +
    `and the strongest is ${highestDomain?.label} (${round(highestDomain?.score, 2)}).`;
}

/**
 * Build a structured explainability report object.
 */
export function buildExplainabilityReport({ systemName, compositeScore, classification, domainBreakdown, confidence, framework, narratives }) {
  return {
    framework,
    systemName,
    compositeScore: round(compositeScore, 2),
    classification,
    confidence,
    summary: generateSummaryText({ systemName, compositeScore, classification, domainBreakdown, confidence, framework }),
    domainBreakdown: domainBreakdown.map(d => ({
      ...d,
      score: round(d.score, 2),
    })),
    narratives: narratives || {},
    generatedAt: new Date().toISOString(),
  };
}