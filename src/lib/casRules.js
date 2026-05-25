// CAS Certification Rules & Tier Requirements
// Based on official CAS framework scoring thresholds

export const TIER_REQUIREMENTS = {
  bronze: { aea_min: 40, ais_min: 24, spi_min: 14, label: "Bronze" },
  silver: { aea_min: 55, ais_min: 36, spi_min: 21, label: "Silver" },
  gold: { aea_min: 70, ais_min: 48, spi_min: 28, label: "Gold" },
};

export const TIER_COLORS = {
  bronze: "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-300",
  silver: "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300",
  gold: "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-700 text-yellow-700 dark:text-yellow-300",
};

/**
 * Get all violations for the current scores
 * Returns array of violation objects with code, message, severity
 */
export function getViolations(aeaTotal, aisTotal, spiTotal) {
  const violations = [];

  // Both AEA and AIS must be scored
  if (aeaTotal === null && aisTotal === null) {
    violations.push({
      code: "MISSING_AEA_AIS",
      message: "Both AEA and AIS must be scored for certification eligibility.",
      severity: "error",
    });
  }

  // AEA minimum threshold for any tier
  if (aeaTotal !== null && aeaTotal < 40) {
    violations.push({
      code: "AEA_TOO_LOW",
      message: `AEA score (${aeaTotal}) is below minimum threshold of 40.`,
      severity: "error",
    });
  }

  // AIS minimum threshold for any tier
  if (aisTotal !== null && aisTotal < 24) {
    violations.push({
      code: "AIS_TOO_LOW",
      message: `AIS score (${aisTotal}) is below minimum threshold of 24.`,
      severity: "error",
    });
  }

  // SPI is optional but if scored must meet minimum
  if (spiTotal !== null && spiTotal < 14) {
    violations.push({
      code: "SPI_TOO_LOW",
      message: `SPI score (${spiTotal}) is below recommended threshold of 14.`,
      severity: "warning",
    });
  }

  return violations;
}

/**
 * Determine the highest tier the assessment qualifies for
 * Returns "gold", "silver", "bronze", or null
 */
export function getEligibleTier(aeaTotal, aisTotal, spiTotal) {
  // Must have both AEA and AIS
  if (aeaTotal === null || aisTotal === null) return null;

  // Check from highest to lowest tier
  if (aeaTotal >= TIER_REQUIREMENTS.gold.aea_min && aisTotal >= TIER_REQUIREMENTS.gold.ais_min) {
    return "gold";
  }
  if (aeaTotal >= TIER_REQUIREMENTS.silver.aea_min && aisTotal >= TIER_REQUIREMENTS.silver.ais_min) {
    return "silver";
  }
  if (aeaTotal >= TIER_REQUIREMENTS.bronze.aea_min && aisTotal >= TIER_REQUIREMENTS.bronze.ais_min) {
    return "bronze";
  }

  return null;
}

/**
 * Get tier label and color for display
 */
export function getTierInfo(tier) {
  if (!tier) return null;
  return {
    label: TIER_REQUIREMENTS[tier].label,
    color: TIER_COLORS[tier],
  };
}

/**
 * Calculate certification validity period from issue date
 * Returns expiration date as ISO string (3 years from issue)
 */
export function getCertificationExpiry(issuedAt) {
  if (!issuedAt) return null;
  const date = new Date(issuedAt);
  date.setFullYear(date.getFullYear() + 3);
  return date.toISOString();
}

/**
 * Check if a certification is still valid
 */
export function isCertificationValid(issuedAt) {
  if (!issuedAt) return false;
  const expiry = getCertificationExpiry(issuedAt);
  return new Date() < new Date(expiry);
}