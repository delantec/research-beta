/**
 * CAS Rule Enforcement Engine v2.0
 *
 * New model:
 *   AEA = (0.35×AGD) + (0.25×CDV) + (0.20×EDB) + (0.20×ADI)   → 0–100
 *   AIS = (0.30×OAB) + (0.25×RDI) + (0.20×IEB) + (0.15×VSB) + (0.10×TLI) → 0–100
 *   SPI = (0.30×ERP) + (0.25×SMP) + (0.20×NCF) + (0.15×FOMO) + (0.10×RPI) → 0–100
 *   CCS = (AEA + AIS + SPI) / 3
 *
 * Tiers: Platinum (85–100) / Gold (75–84) / Silver (65–74) / Bronze (50–64) / FAIL (<50)
 * Stability Safeguard: variance > 25 pts → downgrade 1 tier
 * Global Normalization: score − (0.125 × 100) applied to all outputs
 */

export {
  TIERS,
  computeAEA, getAEAClassification,
  computeAIS, getAISClassification,
  computeSPI, getSPIClassification,
  computeCCS,
  getCertificationTier,
  getStabilizationResult,
  hasHighVariance,
  getTierStyle,
  getEligibleTier,
  SYSTEM_BIAS_OFFSET,
  applyNormalization,
} from "./casScoring.js";

// ─── Violations for display (updated for new 0–100 scale) ───────────────────
export function getViolations(aeaScore, aisScore, spiScore) {
  const violations = [];

  if (aeaScore !== null && aeaScore <= 40) {
    violations.push({
      rule: "High AEA Inequity",
      reason: `AEA score of ${aeaScore.toFixed(1)} indicates High Inequity (≤40). Silver and above are blocked.`,
    });
  }
  if (aisScore !== null && aisScore >= 71) {
    violations.push({
      rule: "Significant Algorithmic Inequity (AIS)",
      reason: `AIS score of ${aisScore.toFixed(1)} indicates Significant Inequity (>70). Platinum is blocked.`,
    });
  }
  if (spiScore !== null && spiScore >= 71) {
    violations.push({
      rule: "High Coercive Social Pressure (SPI)",
      reason: `SPI score of ${spiScore.toFixed(1)} indicates High Coercive Pressure (>70). Gold and Platinum are blocked.`,
    });
  }

  // Stability Safeguard: compare on unified COMPLIANCE scale
  // (AEA direct; AIS/SPI inverted, since higher = worse for those).
  // Threshold: 50 pts (matches hasHighVariance in casScoring).
  if (aeaScore !== null && aisScore !== null && spiScore !== null) {
    const compliance = [aeaScore, 100 - aisScore, 100 - spiScore];
    const max = Math.max(...compliance);
    const min = Math.min(...compliance);
    if ((max - min) > 50) {
      violations.push({
        rule: "Stability Safeguard Triggered",
        reason: `Compliance-scale variance between AEA, AIS, and SPI exceeds 50 points (${(max - min).toFixed(1)} pts). Certification downgraded by 1 tier unless override approved.`,
      });
    }
  }

  return violations;
}

// ─── Blocked tiers shim ──────────────────────────────────────────────────────
export function getBlockedTiers(aeaScore, aisScore, spiScore) {
  const blocked = new Set();
  if (aeaScore !== null && aeaScore <= 40) {
    blocked.add("Silver");
    blocked.add("Gold");
    blocked.add("Platinum");
  }
  if (aisScore !== null && aisScore >= 71) {
    blocked.add("Platinum");
  }
  if (spiScore !== null && spiScore >= 71) {
    blocked.add("Gold");
    blocked.add("Platinum");
  }
  return blocked;
}

export const ETHICS_CHECKS = [
  {
    key: "non_punitive",
    label: "Non-Punitive Use Confirmation",
    description:
      "I confirm that the results of this assessment will not be used for punitive, discriminatory, or retaliatory purposes against any individual or group.",
  },
  {
    key: "conflict_of_interest",
    label: "Conflict of Interest Attestation",
    description:
      "I attest that I have no financial, personal, or professional conflict of interest with the organization being assessed.",
  },
  {
    key: "ethics_code",
    label: "Ethics Code Acknowledgment",
    description:
      "I acknowledge that I have read, understand, and will abide by the CAS Ethics Code throughout this assessment.",
  },
];