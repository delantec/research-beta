/**
 * C.A.S. DETERMINISTIC SCORING ENGINE
 * Exact implementation per specification.
 */

// ─── Step 1: Indicator normalization scale ───────────────────────────────────
// 0=None, 20=Minimal, 40=Low, 60=Moderate, 80=High, 100=Severe
// Indicators are entered directly on this 0–100 scale via sliders.

function safeNum(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

// ─── Step 2: Domain Scores ───────────────────────────────────────────────────

// AEA = (NotificationPressure + InfiniteScroll + VariableRewards + EngagementLoops) / 4
export function computeAEA({ NotificationPressure, InfiniteScroll, VariableRewards, EngagementLoops } = {}) {
  const a = safeNum(NotificationPressure);
  const b = safeNum(InfiniteScroll);
  const c = safeNum(VariableRewards);
  const d = safeNum(EngagementLoops);
  return (a + b + c + d) / 4;
}

// AIS = (PersonalizationDepth + AlgorithmOpacity + RecommendationStrength + BehavioralPrediction) / 4
export function computeAIS({ PersonalizationDepth, AlgorithmOpacity, RecommendationStrength, BehavioralPrediction } = {}) {
  const a = safeNum(PersonalizationDepth);
  const b = safeNum(AlgorithmOpacity);
  const c = safeNum(RecommendationStrength);
  const d = safeNum(BehavioralPrediction);
  return (a + b + c + d) / 4;
}

// SPI = (SocialValidation + ScarcityMechanics + FOMO + PeerInfluence) / 4
export function computeSPI({ SocialValidation, ScarcityMechanics, FOMO, PeerInfluence } = {}) {
  const a = safeNum(SocialValidation);
  const b = safeNum(ScarcityMechanics);
  const c = safeNum(FOMO);
  const d = safeNum(PeerInfluence);
  return (a + b + c + d) / 4;
}

// CCS = (CognitiveLoad + DecisionFatigue + AttentionFragmentation + InterfaceComplexity) / 4
export function computeCCS({ CognitiveLoad, DecisionFatigue, AttentionFragmentation, InterfaceComplexity } = {}) {
  const a = safeNum(CognitiveLoad);
  const b = safeNum(DecisionFatigue);
  const c = safeNum(AttentionFragmentation);
  const d = safeNum(InterfaceComplexity);
  return (a + b + c + d) / 4;
}

// ─── Steps 3–9: Final CAS Score ──────────────────────────────────────────────
export function computeFinalCAS(aeaIndicators, aisIndicators, spiIndicators, ccsIndicators) {
  const AEA = computeAEA(aeaIndicators);
  const AIS = computeAIS(aisIndicators);
  const SPI = computeSPI(spiIndicators);
  const CCS = computeCCS(ccsIndicators);

  const infiniteScroll = safeNum(aeaIndicators?.InfiniteScroll);
  const variableRewards = safeNum(aeaIndicators?.VariableRewards);
  const recommendationStrength = safeNum(aisIndicators?.RecommendationStrength);

  // All 4 domains are scored (16 indicators total, 4 per domain)
  const observedIndicators = 16;
  const totalIndicators = 16;

  return calculateCAS({ AEA, AIS, SPI, CCS, infiniteScroll, variableRewards, recommendationStrength, observedIndicators, totalIndicators });
}

export function calculateCAS({ AEA, AIS, SPI, CCS, infiniteScroll, variableRewards, recommendationStrength, observedIndicators, totalIndicators }) {
  const influencePressure = (AEA * 0.55) + (AIS * 0.45);
  const behavioralReinforcement = (SPI * 0.60) + (CCS * 0.40);
  const casBase = Math.sqrt(influencePressure * behavioralReinforcement);

  const manipulationAmplifier = Math.min(
    (infiniteScroll * variableRewards * recommendationStrength) / 10000,
    100
  );
  const amplifierContribution = manipulationAmplifier * 0.15;
  const adjustedScore = casBase + amplifierContribution;

  const criticalCount = [AEA, AIS, SPI, CCS].filter(s => s >= 90).length;
  let escalation = 0;
  if (criticalCount >= 3) escalation = 15;
  else if (criticalCount === 2) escalation = 10;
  else if (criticalCount === 1) escalation = 5;

  const finalCAS = Math.min(Math.max(adjustedScore + escalation, 0), 100);

  const confidence = (observedIndicators / totalIndicators) * 100;

  let classification = "Minimal";
  if (finalCAS >= 90) classification = "Critical";
  else if (finalCAS >= 80) classification = "Severe";
  else if (finalCAS >= 60) classification = "Elevated";
  else if (finalCAS >= 40) classification = "Moderate";
  else if (finalCAS >= 20) classification = "Low";

  return {
    AEA: parseFloat(AEA.toFixed(2)),
    AIS: parseFloat(AIS.toFixed(2)),
    SPI: parseFloat(SPI.toFixed(2)),
    CCS: parseFloat(CCS.toFixed(2)),
    influencePressure: parseFloat(influencePressure.toFixed(2)),
    behavioralReinforcement: parseFloat(behavioralReinforcement.toFixed(2)),
    casBase: parseFloat(casBase.toFixed(2)),
    manipulationAmplifier: parseFloat(manipulationAmplifier.toFixed(4)),
    amplifierContribution: parseFloat(amplifierContribution.toFixed(2)),
    adjustedScore: parseFloat(adjustedScore.toFixed(2)),
    escalation,
    confidence: parseFloat(confidence.toFixed(1)),
    finalCAS: parseFloat(finalCAS.toFixed(2)),
    classification,
  };
}

// ─── Step 10: Confidence ─────────────────────────────────────────────────────
// Confidence = (ObservedIndicators / TotalIndicators) × 100
// Does NOT modify FinalCAS
export function computeConfidence(observedCount, totalCount = 16) {
  if (totalCount === 0) return 0;
  return parseFloat(((observedCount / totalCount) * 100).toFixed(1));
}

// ─── Step 11: Classification ─────────────────────────────────────────────────
export function getCASClassification(score) {
  if (score < 20) return { label: "Minimal", color: "emerald" };
  if (score < 40) return { label: "Low", color: "green" };
  if (score < 60) return { label: "Moderate", color: "amber" };
  if (score < 80) return { label: "Elevated", color: "orange" };
  if (score < 90) return { label: "Severe", color: "red" };
  return { label: "Critical", color: "red" };
}

// Domain-level classification (same scale)
export function getDomainClassification(score) {
  return getCASClassification(score);
}

// ─── Legacy shims for any existing consumers ─────────────────────────────────
export function getAEAClassification(score) { return getDomainClassification(score); }
export function getAISClassification(score) { return getDomainClassification(score); }
export function getSPIClassification(score) { return getDomainClassification(score); }

// CCS convenience (used by CertificationWorkflow etc.)
export function computeCCSFromDomains(aeaScore, aisScore, spiScore) {
  // kept for backward compat — returns simple average of three domain scores
  return parseFloat(((aeaScore + aisScore + spiScore) / 3).toFixed(2));
}

export function hasHighVariance(aeaScore, aisScore, spiScore) {
  const scores = [aeaScore, aisScore, spiScore];
  return (Math.max(...scores) - Math.min(...scores)) > 50;
}

export function getCertificationTier(aeaScore, aisScore, spiScore) {
  const avg = (aeaScore + aisScore + spiScore) / 3;
  if (avg >= 90) return "Critical";
  if (avg >= 80) return "Severe";
  if (avg >= 60) return "Elevated";
  if (avg >= 40) return "Moderate";
  if (avg >= 20) return "Low";
  return "Minimal";
}

export function getEligibleTier(aea, ais, spi) {
  return getCertificationTier(aea, ais, spi);
}

export function getTierStyle(tier) {
  switch (tier) {
    case "Critical": return { bg: "bg-red-100 dark:bg-red-900/30", text: "text-red-700 dark:text-red-300", border: "border-red-300 dark:border-red-600" };
    case "Severe":   return { bg: "bg-orange-100 dark:bg-orange-900/30", text: "text-orange-700 dark:text-orange-300", border: "border-orange-300 dark:border-orange-600" };
    case "Elevated": return { bg: "bg-amber-100 dark:bg-amber-900/30", text: "text-amber-700 dark:text-amber-300", border: "border-amber-300 dark:border-amber-600" };
    case "Moderate": return { bg: "bg-yellow-100 dark:bg-yellow-900/30", text: "text-yellow-700 dark:text-yellow-300", border: "border-yellow-300 dark:border-yellow-600" };
    case "Low":      return { bg: "bg-green-100 dark:bg-green-900/30", text: "text-green-700 dark:text-green-300", border: "border-green-300 dark:border-green-600" };
    case "Minimal":  return { bg: "bg-emerald-100 dark:bg-emerald-900/30", text: "text-emerald-700 dark:text-emerald-300", border: "border-emerald-300 dark:border-emerald-600" };
    default:         return { bg: "bg-slate-100", text: "text-slate-600", border: "border-slate-300" };
  }
}

export const TIERS = ["Minimal", "Low", "Moderate", "Elevated", "Severe", "Critical"];
export const SYSTEM_BIAS_OFFSET = 0;
export function applyNormalization(s) { return s; }
export function getStabilizationResult() { return "N/A"; }