/**
 * CAS Rule Enforcement Engine
 *
 * Thresholds (adjust as needed per CAS spec):
 *   AEA High Exposure cap  : total > 3.5  → blocks Gold & Platinum
 *   AIS Structural Inequity cap: total > 25  → blocks Platinum
 *   SPI Safeguard minimum  : total < 7   → blocks Silver, Gold & Platinum
 *
 * Tiers: Bronze < Silver < Gold < Platinum
 */

export const TIERS = ["Bronze", "Silver", "Gold", "Platinum"];

export const TIER_THRESHOLDS = {
  Bronze:   { aea: 0,   ais: 0,  spi: 0  },
  Silver:   { aea: 1.5, ais: 10, spi: 7  },
  Gold:     { aea: 2.5, ais: 18, spi: 10 },
  Platinum: { aea: 3.5, ais: 22, spi: 13 },
};

// Returns list of { rule, reason } violations given the three totals
export function getViolations(aeaTotal, aisTotal, spiTotal) {
  const violations = [];

  if (aeaTotal !== null && aeaTotal > 3.5) {
    violations.push({
      rule: "High Exposure Cap (AEA)",
      reason: `AEA total of ${aeaTotal.toFixed(2)} exceeds the High Exposure cap of 3.5. Gold and Platinum tiers are blocked.`,
    });
  }

  if (aisTotal !== null && aisTotal > 25) {
    violations.push({
      rule: "Structural Inequity Cap (AIS)",
      reason: `AIS total of ${aisTotal} exceeds the Structural Inequity cap of 25. Platinum tier is blocked.`,
    });
  }

  if (spiTotal !== null && spiTotal < 7) {
    violations.push({
      rule: "Safeguard Minimum (SPI)",
      reason: `SPI total of ${spiTotal} is below the required Safeguard minimum of 7. Silver, Gold, and Platinum tiers are blocked.`,
    });
  }

  return violations;
}

// Returns the set of tiers that are blocked given the three totals
export function getBlockedTiers(aeaTotal, aisTotal, spiTotal) {
  const blocked = new Set();

  if (aeaTotal !== null && aeaTotal > 3.5) {
    blocked.add("Gold");
    blocked.add("Platinum");
  }

  if (aisTotal !== null && aisTotal > 25) {
    blocked.add("Platinum");
  }

  if (spiTotal !== null && spiTotal < 7) {
    blocked.add("Silver");
    blocked.add("Gold");
    blocked.add("Platinum");
  }

  return blocked;
}

// Determine the highest achievable tier given current scores
export function getEligibleTier(aeaTotal, aisTotal, spiTotal) {
  const blocked = getBlockedTiers(aeaTotal, aisTotal, spiTotal);
  const allScored = aeaTotal !== null && aisTotal !== null && spiTotal !== null;
  if (!allScored) return null;

  // Find highest passing tier
  let best = null;
  for (const tier of TIERS) {
    if (blocked.has(tier)) continue;
    const t = TIER_THRESHOLDS[tier];
    if (aeaTotal >= t.aea && aisTotal >= t.ais && spiTotal >= t.spi) {
      best = tier;
    }
  }
  return best;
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