/**
 * CASEDU ESCALATION ENGINE
 * Determines whether a student's readiness score and domain profile
 * requires escalated intervention, and at what level.
 *
 * Escalation Levels:
 *   0 — None      (no escalation needed)
 *   1 — Monitor   (watch for decline)
 *   2 — Support   (targeted academic support recommended)
 *   3 — Intervene (structured intervention required)
 *   4 — Critical  (immediate multi-domain intervention)
 *
 * Rules are deterministic — no LLM involved.
 */

import { classifyDomainFlag } from './readinessClassifier.js';

/**
 * Run the escalation engine.
 * @param {object} params
 * @param {number} params.compositeScore
 * @param {{ ARA: number, RCS: number, CSI: number, SDS: number }} params.domainScores
 * @returns {{ level: number, label: string, triggers: string[], recommendation: string }}
 */
export function runEscalation({ compositeScore, domainScores }) {
  const triggers = [];

  // Count critical and warning domains
  const flags = Object.entries(domainScores).map(([domain, score]) => ({
    domain,
    flag: classifyDomainFlag(score),
    score,
  }));

  const criticalDomains = flags.filter(f => f.flag === 'critical');
  const warningDomains  = flags.filter(f => f.flag === 'warning');

  if (criticalDomains.length >= 3) {
    triggers.push(`${criticalDomains.length} domains below critical threshold`);
  }
  if (compositeScore < 35) {
    triggers.push('Composite score in Critical tier');
  }
  if (compositeScore < 55 && criticalDomains.length >= 1) {
    triggers.push('At-Risk composite with at least one critical domain');
  }
  if (warningDomains.length >= 3 && compositeScore < 65) {
    triggers.push('Multiple warning-level domains with below-average composite');
  }
  if (criticalDomains.some(f => f.domain === 'ARA')) {
    triggers.push('Academic Readiness domain is in critical range');
  }
  if (criticalDomains.some(f => f.domain === 'RCS')) {
    triggers.push('Research Competency domain is in critical range');
  }

  // Determine escalation level
  let level = 0;
  if (compositeScore >= 70 && criticalDomains.length === 0) {
    level = 0;
  } else if (compositeScore >= 55 && criticalDomains.length === 0) {
    level = 1;
  } else if (compositeScore >= 55 || (criticalDomains.length === 1 && compositeScore >= 45)) {
    level = 2;
  } else if (compositeScore >= 35 || criticalDomains.length <= 2) {
    level = 3;
  } else {
    level = 4;
  }

  const labels = ['None', 'Monitor', 'Support', 'Intervene', 'Critical'];
  const recommendations = [
    'No intervention needed. Continue standard academic pathway.',
    'Monitor student progress at next milestone. No immediate action required.',
    'Recommend tutoring, academic advising, or supplemental instruction in flagged domains.',
    'Structured intervention plan required. Coordinate with academic support services.',
    'Immediate multi-domain intervention. Refer to student success office and faculty advisor.',
  ];

  return {
    level,
    label: labels[level],
    triggers,
    recommendation: recommendations[level],
  };
}