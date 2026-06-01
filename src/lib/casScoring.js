/**
 * CAS Certification Scoring Engine v2.0
 *
 * Implements the recalibrated AEA, AIS, SPI weighted formulas,
 * Composite Certification Score (CCS), certification tiers,
 * stabilization layer, stability safeguard, and global normalization.
 */

// ─── Global Normalization ────────────────────────────────────────────────────
export const SYSTEM_BIAS_OFFSET = 0.125; // midpoint of 0.10–0.15 range

export function applyNormalization(rawScore) {
  return Math.max(0, Math.min(100, rawScore - SYSTEM_BIAS_OFFSET * 100));
}

// Coerce any input to a safe number in 0–100 range.
// Non-numeric / null / undefined / NaN → 0. Out-of-range values are clamped.
function safeNum(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

// ─── AEA ────────────────────────────────────────────────────────────────────
// Inputs: AGD, CDV, EDB, ADI — each 0–100
// Tolerance fix: IF AGD imbalance < 0.25 (i.e. AGD raw score > 75), apply NO PENALTY
export function computeAEA({ AGD, CDV, EDB, ADI } = {}) {
  const agd = safeNum(AGD);
  const cdv = safeNum(CDV);
  const edb = safeNum(EDB);
  const adi = safeNum(ADI);
  const raw = 0.35 * agd + 0.25 * cdv + 0.20 * edb + 0.20 * adi;
  const agdImbalance = (100 - agd) / 100; // imbalance = 1 - normalized AGD
  const hasTolerance = agdImbalance < 0.25;
  const adjusted = hasTolerance ? raw : raw; // no penalty deduction when imbalance < 0.25
  return applyNormalization(adjusted);
}

export function getAEAClassification(score) {
  if (score <= 40) return { label: "High Inequity", color: "red" };
  if (score <= 70) return { label: "Moderate", color: "amber" };
  return { label: "Acceptable", color: "emerald" };
}

// ─── AIS ────────────────────────────────────────────────────────────────────
// Inputs: OAB, RDI, IEB, VSB, TLI — each 0–100
// Critical fix: IF all bias signals < 0.30 (i.e. raw values < 30), floor AIS at Moderate baseline (41)
export function computeAIS({ OAB, RDI, IEB, VSB, TLI } = {}) {
  const oab = safeNum(OAB);
  const rdi = safeNum(RDI);
  const ieb = safeNum(IEB);
  const vsb = safeNum(VSB);
  const tli = safeNum(TLI);
  const raw = 0.30 * oab + 0.25 * rdi + 0.20 * ieb + 0.15 * vsb + 0.10 * tli;
  const allSignalsLow = oab < 30 && rdi < 30 && ieb < 30 && vsb < 30 && tli < 30;
  const normalized = applyNormalization(raw);
  // Floor at Moderate baseline when all signals are below threshold
  return allSignalsLow ? Math.max(41, normalized) : normalized;
}

export function getAISClassification(score) {
  if (score <= 40) return { label: "Low Inequity", color: "emerald" };
  if (score <= 70) return { label: "Moderate", color: "amber" };
  return { label: "Significant Inequity", color: "red" };
}

// ─── SPI ────────────────────────────────────────────────────────────────────
// Inputs: ERP, SMP, NCF, FOMO, RPI — each 0–100
// Critical fix: IF ERP < 40 AND SMP < 40, cap SPI at Moderate (≤70)
export function computeSPI({ ERP, SMP, NCF, FOMO, RPI } = {}) {
  const erp = safeNum(ERP);
  const smp = safeNum(SMP);
  const ncf = safeNum(NCF);
  const fomo = safeNum(FOMO);
  const rpi = safeNum(RPI);
  const raw = 0.30 * erp + 0.25 * smp + 0.20 * ncf + 0.15 * fomo + 0.10 * rpi;
  const normalized = applyNormalization(raw);
  const capAtModerate = erp < 40 && smp < 40;
  return capAtModerate ? Math.min(70, normalized) : normalized;
}

export function getSPIClassification(score) {
  if (score <= 40) return { label: "Low Pressure", color: "emerald" };
  if (score <= 70) return { label: "Moderate", color: "amber" };
  return { label: "High Coercive Pressure", color: "red" };
}

// ─── Composite Certification Score ──────────────────────────────────────────
// CCS reflects overall COMPLIANCE. AEA is "higher = better" but AIS and SPI
// are "higher = worse" (inequity / pressure). To compute a meaningful composite,
// invert AIS and SPI to a compliance scale (100 - score) so that a clean site
// (high AEA, low AIS, low SPI) produces a HIGH composite score.
export function computeCCS(aeaScore, aisScore, spiScore) {
  const aeaCompliance = aeaScore;
  const aisCompliance = 100 - aisScore;
  const spiCompliance = 100 - spiScore;
  return +((aeaCompliance + aisCompliance + spiCompliance) / 3).toFixed(2);
}

// ─── Stability Variance Check ────────────────────────────────────────────────
// Variance must compare scores on the SAME directional scale.
// AEA is "higher = better" (equity present).
// AIS and SPI are "higher = worse" (more inequity / pressure).
// We invert AIS and SPI to a compliance scale (100 - score) before comparing,
// so a clean site (high AEA, low AIS, low SPI) does NOT trigger false variance.
export function hasHighVariance(aeaScore, aisScore, spiScore) {
  const aeaCompliance = aeaScore;
  const aisCompliance = 100 - aisScore;
  const spiCompliance = 100 - spiScore;
  const scores = [aeaCompliance, aisCompliance, spiCompliance];
  const max = Math.max(...scores);
  const min = Math.min(...scores);
  // Threshold raised from 25 → 50: only flag genuine inconsistency between
  // compliance dimensions, not normal spread on clean sites.
  return (max - min) > 50;
}

// ─── Certification Tiers ────────────────────────────────────────────────────
export const TIERS = ["FAIL", "Bronze", "Silver", "Gold", "Platinum"];

export function getCertificationTier(aeaScore, aisScore, spiScore, varianceOverrideApproved = false) {
  const ccs = computeCCS(aeaScore, aisScore, spiScore);
  // Evaluate all metrics on a unified COMPLIANCE scale (higher = better).
  // AEA is already compliance-oriented; AIS and SPI must be inverted.
  const compliance = [aeaScore, 100 - aisScore, 100 - spiScore];
  const metricsBelow40 = compliance.filter(s => s < 40).length;
  const metricsBelow60 = compliance.filter(s => s < 60).length;
  const metricsAbove75 = compliance.filter(s => s >= 75).length;
  const metricsAbove80 = compliance.filter(s => s >= 80).length;
  const allAbove50 = compliance.every(s => s >= 50);

  let tier;

  // FAIL: CCS < 50 OR 2+ metrics below 40
  if (ccs < 50 || metricsBelow40 >= 2) {
    tier = "FAIL";
  }
  // Bronze: No more than 1 metric below 40
  else if (metricsBelow40 <= 1 && ccs < 65) {
    tier = "Bronze";
  }
  // Silver: All metrics above 50, no severe flags
  else if (allAbove50 && ccs < 75 && metricsBelow60 === 0) {
    tier = "Silver";
  }
  // Gold: At least 2 metrics above 75, no metric below 60
  else if (metricsAbove75 >= 2 && metricsBelow60 === 0 && ccs < 85) {
    tier = "Gold";
  }
  // Platinum: All 3 metrics above 80, no systemic risk flags, CCS 85–100
  else if (metricsAbove80 === 3 && ccs >= 85) {
    tier = "Platinum";
  }
  // Fallback by CCS band when stricter tier-specific conditions aren't met.
  // Ensures a high CCS never falls through to FAIL just because a single
  // tier-specific gate (e.g. "≥2 metrics above 75") wasn't satisfied.
  else if (ccs >= 85) {
    tier = "Gold";
  }
  else if (ccs >= 75) {
    tier = "Gold";
  }
  else if (ccs >= 65) {
    tier = "Silver";
  }
  else if (ccs >= 50) {
    tier = "Bronze";
  }
  else {
    tier = "FAIL";
  }

  // Stability Safeguard: downgrade 1 tier if variance exceeds threshold.
  // SKIP downgrade when a Certified CAS Assessor's variance override has been approved
  // by the Authority (e.g. SPI=0 reflecting extremely low pressure on a compliant site).
  if (tier !== "FAIL" && hasHighVariance(aeaScore, aisScore, spiScore) && !varianceOverrideApproved) {
    const idx = TIERS.indexOf(tier);
    tier = TIERS[Math.max(0, idx - 1)];
  }

  return tier;
}

// ─── Certification Stabilization Layer ──────────────────────────────────────
// Evaluate on unified compliance scale (AEA direct, AIS/SPI inverted).
export function getStabilizationResult(aeaScore, aisScore, spiScore) {
  const compliance = [aeaScore, 100 - aisScore, 100 - spiScore];
  const metricsAbove70 = compliance.filter(s => s >= 70).length;
  const metricsBelow40 = compliance.filter(s => s < 40).length;
  const allBetween50and70 = compliance.every(s => s >= 50 && s <= 70);

  if (metricsBelow40 >= 2) return "FAIL";
  if (allBetween50and70) return "CONDITIONAL PASS";
  if (metricsAbove70 >= 2 && metricsBelow40 <= 1) return "PASS";
  return "CONDITIONAL PASS";
}

// ─── UI Helpers ─────────────────────────────────────────────────────────────
export function getTierStyle(tier) {
  switch (tier) {
    case "Platinum": return { bg: "bg-purple-100 dark:bg-purple-900/30", text: "text-purple-700 dark:text-purple-300", border: "border-purple-300 dark:border-purple-600" };
    case "Gold":     return { bg: "bg-amber-100 dark:bg-amber-900/30",   text: "text-amber-700 dark:text-amber-300",   border: "border-amber-300 dark:border-amber-600" };
    case "Silver":   return { bg: "bg-slate-100 dark:bg-slate-700/40",   text: "text-slate-600 dark:text-slate-300",   border: "border-slate-300 dark:border-slate-500" };
    case "Bronze":   return { bg: "bg-orange-100 dark:bg-orange-900/30", text: "text-orange-700 dark:text-orange-300", border: "border-orange-300 dark:border-orange-600" };
    case "FAIL":     return { bg: "bg-red-100 dark:bg-red-900/30",       text: "text-red-700 dark:text-red-300",       border: "border-red-300 dark:border-red-600" };
    default:         return { bg: "bg-slate-100",                         text: "text-slate-600",                       border: "border-slate-300" };
  }
}

// ─── Legacy compatibility shims (used by casRules consumers) ────────────────
// The old casRules.js exported getEligibleTier, getViolations, getBlockedTiers
// These shims allow existing consumers to still work while using new logic.
export function getEligibleTier(aeaTotal, aisTotal, spiTotal) {
  if (aeaTotal === null || aisTotal === null || spiTotal === null) return null;
  return getCertificationTier(aeaTotal, aisTotal, spiTotal);
}