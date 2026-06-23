/**
 * CASEDU CONFIDENCE ENGINE
 * Thin wrapper around the shared confidence engine,
 * pre-configured for CASEdu indicator counts.
 */

import { calculateConfidence, aggregateConfidence } from '../shared/confidenceEngine.js';

export const CASEDU_INDICATOR_COUNTS = {
  ARA: 5,
  RCS: 5,
  CSI: 5,
  SDS: 5,
};

/**
 * Calculate domain-level confidence for a CASEdu domain.
 * @param {string} domain - 'ARA' | 'RCS' | 'CSI' | 'SDS'
 * @param {object} dataAvailability - { hasCrawlerData, hasSignals, hasEvidence, hasNarrative, scoredIndicators }
 */
export function casEduDomainConfidence(domain, dataAvailability = {}) {
  return calculateConfidence({
    indicatorCount: dataAvailability.scoredIndicators ?? CASEDU_INDICATOR_COUNTS[domain],
    totalIndicators: CASEDU_INDICATOR_COUNTS[domain],
    hasCrawlerData: dataAvailability.hasCrawlerData ?? false,
    hasSignals:     dataAvailability.hasSignals ?? false,
    hasEvidence:    dataAvailability.hasEvidence ?? false,
    hasNarrative:   dataAvailability.hasNarrative ?? false,
  });
}

export { aggregateConfidence };