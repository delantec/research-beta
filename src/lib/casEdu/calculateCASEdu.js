/**
 * CALCULATECASEDU — Top-Level CASEdu Orchestrator
 *
 * This is the single entry point for the complete CASEdu scoring pipeline.
 *
 * Full Pipeline:
 *   Indicators (raw 0–100 per indicator)
 *     ↓ Domain Calculators (ARA, RCS, CSI, SDS)
 *     ↓ Domain Scores
 *     ↓ Student Readiness Model (Readiness Engine + Academic Amplifier)
 *     ↓ CASEdu Composite Score
 *     ↓ Escalation Engine
 *     ↓ Readiness Classification
 *
 * Architecture Rule:
 *   ALL math lives here and in the sub-calculators.
 *   LLM only provides qualitative findings + evidence narratives.
 *   No LLM calls are made from this file.
 */

import { calculateARA } from './domainCalculators/araCalculator.js';
import { calculateRCS } from './domainCalculators/rcsCalculator.js';
import { calculateCSI } from './domainCalculators/csiCalculator.js';
import { calculateSDS } from './domainCalculators/sdsCalculator.js';
import { computeComposite } from './readinessEngine.js';
import { classifyReadiness, classifyDomainFlag } from './readinessClassifier.js';
import { runEscalation } from './escalationEngine.js';
import { casEduDomainConfidence, aggregateConfidence } from './confidenceEngine.js';
import { buildCASEduExplainabilityReport } from './explainabilityEngine.js';

/**
 * Run the full CASEdu scoring pipeline.
 *
 * @param {object} params
 * @param {string} params.studentName - Name/ID of the student or assessment target
 * @param {object} params.indicatorScores - Flat map of all indicator scores, e.g. { ARA1: 75, ARA2: 60, ... }
 * @param {object} [params.narratives] - LLM-generated evidence narratives per indicator key
 * @param {object} [params.dataAvailability] - { hasCrawlerData, hasSignals, hasEvidence, hasNarrative } per domain
 *
 * @returns {object} Full CASEdu result object
 */
export function calculateCASEdu({
  studentName = 'Student',
  indicatorScores = {},
  narratives = {},
  dataAvailability = {},
}) {
  // ── Step 1: Domain Calculators ──────────────────────────────────────────
  const ara = calculateARA(indicatorScores);
  const rcs = calculateRCS(indicatorScores);
  const csi = calculateCSI(indicatorScores);
  const sds = calculateSDS(indicatorScores);

  const domainScores = {
    ARA: ara.domainScore,
    RCS: rcs.domainScore,
    CSI: csi.domainScore,
    SDS: sds.domainScore,
  };

  const domainBreakdowns = {
    ARA: ara.breakdown,
    RCS: rcs.breakdown,
    CSI: csi.breakdown,
    SDS: sds.breakdown,
  };

  // ── Step 2: Domain Flags ────────────────────────────────────────────────
  const domainFlags = Object.fromEntries(
    Object.entries(domainScores).map(([k, v]) => [k, classifyDomainFlag(v)])
  );

  // ── Step 3: Student Readiness Model (Composite + Amplifier) ─────────────
  const { compositeScore, rawComposite, amplifierAdjustments, domainWeights } = computeComposite(domainScores);

  // ── Step 4: Readiness Classification ────────────────────────────────────
  const classification = classifyReadiness(compositeScore);

  // ── Step 5: Escalation Engine ───────────────────────────────────────────
  const escalation = runEscalation({ compositeScore, domainScores });

  // ── Step 6: Confidence Engine ───────────────────────────────────────────
  const domainConfidences = Object.entries(domainScores).map(([domain]) => {
    const avail = dataAvailability[domain] || dataAvailability.global || {};
    return casEduDomainConfidence(domain, avail).score;
  });
  const confidence = aggregateConfidence(domainConfidences);

  // ── Step 7: Explainability Report ───────────────────────────────────────
  const explainabilityReport = buildCASEduExplainabilityReport({
    studentName,
    compositeScore,
    classification: classification.label,
    domainScores,
    domainWeights,
    confidence,
    narratives,
  });

  return {
    // Core result
    compositeScore,
    rawComposite,
    classification,
    escalation,
    confidence,

    // Domain detail
    domainScores,
    domainFlags,
    domainBreakdowns,
    domainWeights,
    amplifierAdjustments,

    // Explainability
    explainabilityReport,
    narratives,

    // Metadata
    studentName,
    scoredAt: new Date().toISOString(),
    framework: 'CASEdu',
    version: '1.0.0',
  };
}