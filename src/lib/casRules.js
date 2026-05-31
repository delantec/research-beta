/**
 * CAS Rule Enforcement Engine
 *
 * Thresholds:
 *   AEA High Exposure cap  : total > 3.5  → blocks Gold & Platinum
 *                            total > 10   → blocks ALL tiers (Bronze included)
 *   AIS Structural Inequity cap: total > 25  → blocks Platinum
 *                                total > 35  → blocks Gold & Platinum
 *   SPI Safeguard minimum  : total < 7   → blocks Silver, Gold & Platinum
 *                            total < 3   → blocks ALL tiers (Bronze included)
 *   Combined rule: AEA > 3.5 AND SPI < 7 → blocks ALL tiers (no safe floor)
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
  const allTiersBlocked = _allTiersBlocked(aeaTotal, aisTotal, spiTotal);

  if (aeaTotal !== null && aeaTotal > 3.5) {
    const allBlocked = aeaTotal > 10 || allTiersBlocked;
    violations.push({
      rule: "High Exposure Cap (AEA)",
      reason: allBlocked
        ? `AEA total of ${aeaTotal.toFixed(2)} is critically high. All certification tiers are blocked.`
        : `AEA total of ${aeaTotal.toFixed(2)} exceeds the High Exposure cap of 3.5. Gold and Platinum tiers are blocked.`,
    });
  }

  if (aisTotal !== null && aisTotal > 25) {
    const goldBlocked = aisTotal > 35;
    violations.push({
      rule: "Structural Inequity Cap (AIS)",
      reason: goldBlocked
        ? `AIS total of ${aisTotal} critically exceeds the Structural Inequity cap. Gold and Platinum tiers are blocked.`
        : `AIS total of ${aisTotal} exceeds the Structural Inequity cap of 25. Platinum tier is blocked.`,
    });
  }

  if (spiTotal !== null && spiTotal < 7) {
    const allBlocked = spiTotal < 3 || allTiersBlocked;
    violations.push({
      rule: "Safeguard Minimum (SPI)",
      reason: allBlocked
        ? `SPI total of ${spiTotal} is critically below the Safeguard minimum. All certification tiers are blocked.`
        : `SPI total of ${spiTotal} is below the required Safeguard minimum of 7. Silver, Gold, and Platinum tiers are blocked.`,
    });
  }

  if (allTiersBlocked && violations.length > 0) {
    violations.push({
      rule: "Combined Structural Failure",
      reason: "The combination of high attention exposure and insufficient safeguards disqualifies this platform from any CAS certification tier, including Bronze.",
    });
  }

  return violations;
}

// Internal helper: checks if the combination of scores blocks all tiers
function _allTiersBlocked(aeaTotal, aisTotal, spiTotal) {
  if (aeaTotal !== null && aeaTotal > 10) return true;
  if (spiTotal !== null && spiTotal < 3) return true;
  // Combined rule: dangerously high exposure AND failed safeguards = no safe floor
  if (aeaTotal !== null && aeaTotal > 3.5 && spiTotal !== null && spiTotal < 7) return true;
  return false;
}

// Returns the set of tiers that are blocked given the three totals
export function getBlockedTiers(aeaTotal, aisTotal, spiTotal) {
  const blocked = new Set();

  if (_allTiersBlocked(aeaTotal, aisTotal, spiTotal)) {
    TIERS.forEach(t => blocked.add(t));
    return blocked;
  }

  if (aeaTotal !== null && aeaTotal > 3.5) {
    blocked.add("Gold");
    blocked.add("Platinum");
  }

  if (aisTotal !== null && aisTotal > 35) {
    blocked.add("Gold");
    blocked.add("Platinum");
  } else if (aisTotal !== null && aisTotal > 25) {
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

  // Tier eligibility:
  // - AEA and AIS are already handled by getBlockedTiers (cap-based, lower is better)
  // - SPI is the only positive minimum threshold (higher is better)
  // So here we only check the SPI minimum; AEA/AIS caps are enforced via blocked set.
  let best = null;
  for (const tier of TIERS) {
    if (blocked.has(tier)) continue;
    const t = TIER_THRESHOLDS[tier];
    if (spiTotal >= t.spi) {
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