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

// ─── AEA ────────────────────────────────────────────────────────────────────
// Inputs: AGD, CDV, EDB, ADI — each 0–100
// Tolerance fix: IF AGD imbalance < 0.25 (i.e. AGD raw score > 75), apply NO PENALTY
export function computeAEA({ AGD, CDV, EDB, ADI }) {
  const raw = 0.35 * AGD + 0.25 * CDV + 0.20 * EDB + 0.20 * ADI;
  const agdImbalance = (100 - AGD) / 100; // imbalance = 1 - normalized AGD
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
export function computeAIS({ OAB, RDI, IEB, VSB, TLI }) {
  const raw = 0.30 * OAB + 0.25 * RDI + 0.20 * IEB + 0.15 * VSB + 0.10 * TLI;
  const allSignalsLow = OAB < 30 && RDI < 30 && IEB < 30 && VSB < 30 && TLI < 30;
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
export function computeSPI({ ERP, SMP, NCF, FOMO, RPI }) {
  const raw = 0.30 * ERP + 0.25 * SMP + 0.20 * NCF + 0.15 * FOMO + 0.10 * RPI;
  const normalized = applyNormalization(raw);
  const capAtModerate = ERP < 40 && SMP < 40;
  return capAtModerate ? Math.min(70, normalized) : normalized;
}

export function getSPIClassification(score) {
  if (score <= 40) return { label: "Low Pressure", color: "emerald" };
  if (score <= 70) return { label: "Moderate", color: "amber" };
  return { label: "High Coercive Pressure", color: "red" };
}

// ─── Composite Certification Score ──────────────────────────────────────────
export function computeCCS(aeaScore, aisScore, spiScore) {
  return +((aeaScore + aisScore + spiScore) / 3).toFixed(2);
}

// ─── Stability Variance Check ────────────────────────────────────────────────
export function hasHighVariance(aeaScore, aisScore, spiScore) {
  const scores = [aeaScore, aisScore, spiScore];
  const max = Math.max(...scores);
  const min = Math.min(...scores);
  return (max - min) > 25;
}

// ─── Certification Tiers ────────────────────────────────────────────────────
export const TIERS = ["FAIL", "Bronze", "Silver", "Gold", "Platinum"];

export function getCertificationTier(aeaScore, aisScore, spiScore) {
  const ccs = computeCCS(aeaScore, aisScore, spiScore);
  const metricsBelow40 = [aeaScore, aisScore, spiScore].filter(s => s < 40).length;
  const metricsBelow60 = [aeaScore, aisScore, spiScore].filter(s => s < 60).length;
  const metricsAbove75 = [aeaScore, aisScore, spiScore].filter(s => s >= 75).length;
  const metricsAbove80 = [aeaScore, aisScore, spiScore].filter(s => s >= 80).length;
  const allAbove50 = [aeaScore, aisScore, spiScore].every(s => s >= 50);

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
  // Fallback Silver/Bronze based on CCS range
  else if (ccs >= 65 && ccs < 75) {
    tier = "Silver";
  }
  else if (ccs >= 50 && ccs < 65) {
    tier = "Bronze";
  }
  else {
    tier = "FAIL";
  }

  // Stability Safeguard: downgrade 1 tier if variance > 25
  if (tier !== "FAIL" && hasHighVariance(aeaScore, aisScore, spiScore)) {
    const idx = TIERS.indexOf(tier);
    tier = TIERS[Math.max(0, idx - 1)];
  }

  return tier;
}

// ─── Certification Stabilization Layer ──────────────────────────────────────
export function getStabilizationResult(aeaScore, aisScore, spiScore) {
  const metricsAbove70 = [aeaScore, aisScore, spiScore].filter(s => s >= 70).length;
  const metricsBelow40 = [aeaScore, aisScore, spiScore].filter(s => s < 40).length;
  const allBetween50and70 = [aeaScore, aisScore, spiScore].every(s => s >= 50 && s <= 70);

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