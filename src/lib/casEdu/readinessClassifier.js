/**
 * CASEDU READINESS CLASSIFIER
 * Deterministic classification of a CASEdu Composite Score → Readiness Tier.
 * No LLM. Pure threshold logic.
 *
 * Tiers (higher score = more ready):
 *   Tier 1 — Highly Ready    (85–100)
 *   Tier 2 — Ready           (70–84)
 *   Tier 3 — Developing      (55–69)
 *   Tier 4 — At Risk         (35–54)
 *   Tier 5 — Critical        (0–34)
 */

import { CLASSIFICATION_BANDS } from '../shared/severityMap.js';

const BANDS = CLASSIFICATION_BANDS.casedu;

/**
 * Classify a CASEdu composite score.
 * @param {number} compositeScore - 0 to 100
 * @returns {{ tier: number, label: string, color: string, description: string }}
 */
export function classifyReadiness(compositeScore) {
  const band = BANDS.find(b => compositeScore >= b.min) || BANDS[BANDS.length - 1];

  const meta = {
    1: { color: 'emerald', description: 'Student demonstrates strong readiness across all domains. Minimal intervention needed.' },
    2: { color: 'blue',    description: 'Student is prepared for college-level academic and research expectations.' },
    3: { color: 'amber',   description: 'Student shows emerging readiness with identifiable gaps requiring targeted support.' },
    4: { color: 'orange',  description: 'Student has significant readiness gaps. Structured intervention is recommended.' },
    5: { color: 'red',     description: 'Student shows critical deficiencies across multiple domains. Immediate intervention required.' },
  }[band.tier];

  return {
    tier: band.tier,
    label: band.label,
    color: meta.color,
    description: meta.description,
  };
}

/**
 * Classify individual domain scores for domain-level flags.
 * @param {number} domainScore
 * @returns {'ok' | 'warning' | 'critical'}
 */
export function classifyDomainFlag(domainScore) {
  if (domainScore >= 70) return 'ok';
  if (domainScore >= 45) return 'warning';
  return 'critical';
}