/**
 * CASEDU EXPLAINABILITY ENGINE
 * Thin wrapper around the shared explainability engine,
 * pre-configured for CASEdu domain labels and framework name.
 */

import { explainFactors, buildExplainabilityReport } from '../shared/explainabilityEngine.js';

export const CASEDU_DOMAIN_LABELS = {
  ARA: 'Academic Readiness Assessment',
  RCS: 'Research Competency Score',
  CSI: 'College Success Index',
  SDS: 'Scholarly Development Score',
};

/**
 * Build a CASEdu explainability report.
 */
export function buildCASEduExplainabilityReport({ studentName, compositeScore, classification, domainScores, domainWeights, confidence, narratives }) {
  const domainBreakdown = Object.entries(domainScores).map(([key, score]) => ({
    key,
    label: CASEDU_DOMAIN_LABELS[key] || key,
    score,
    weight: domainWeights[key] || 0,
  }));

  return buildExplainabilityReport({
    framework: 'CASEdu',
    systemName: studentName || 'Student',
    compositeScore,
    classification,
    domainBreakdown,
    confidence,
    narratives,
  });
}

export { explainFactors };