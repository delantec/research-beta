/**
 * SIA Scoring Engine
 * ─────────────────────────────────────────────────────────────────────────────
 * Scores each SIA flag (AIO / DDIO / RSIO) based on:
 *   1. API score (Attention Pressure Index) — quantitative pressure level
 *   2. ASM score — attention regulation quality
 *   3. ASM behaviors — which safeguard behaviors were activated
 *   4. Crawler signals — AEA / AIS / SPI signal counts and detected patterns
 *   5. Platform type — demographic and structural characteristics
 *   6. Assessment CAS scores — AEA, AIS, SPI totals from formal assessment
 *      scoring (ensures consistency with the platform's assessment data)
 *
 * Each flag gets a score 0–100. Flags scoring >= CONFIRM_THRESHOLD are
 * auto-confirmed. Scores drive severity badges and sort order.
 *
 * Scorers can override any flag confirmation or score at any time.
 */

import { AIO_TRIGGERS, DDIO_FLAGS, RSIO_FLAGS } from "@/lib/siaRegistry";

// Flags scoring at or above this threshold are auto-confirmed
export const CONFIRM_THRESHOLD = 40;

// All social media platforms for consistent scoring across all flags
export const SOCIAL_PLATFORMS = ["TikTok", "Instagram", "Threads", "Bluesky", "X", "Reddit", "Twitch", "YouTube", "Facebook"];

/**
 * Platform demographic profile — used to weight age-related flags.
 */
const PLATFORM_PROFILES = {
  TikTok:    { hasChildren: true,  hasAdolescents: true,  hasOlderAdults: false, isClosedEcosystem: true,  highAlgo: true  },
  Instagram: { hasChildren: false, hasAdolescents: true,  hasOlderAdults: false, isClosedEcosystem: true,  highAlgo: true  },
  X:         { hasChildren: false, hasAdolescents: true,  hasOlderAdults: true,  isClosedEcosystem: false, highAlgo: true  },
  Threads:   { hasChildren: false, hasAdolescents: true,  hasOlderAdults: false, isClosedEcosystem: true,  highAlgo: true  },
  Bluesky:   { hasChildren: false, hasAdolescents: false, hasOlderAdults: false, isClosedEcosystem: false, highAlgo: false },
  Reddit:    { hasChildren: false, hasAdolescents: true,  hasOlderAdults: true,  isClosedEcosystem: false, highAlgo: false },
  YouTube:   { hasChildren: true,  hasAdolescents: true,  hasOlderAdults: true,  isClosedEcosystem: true,  highAlgo: true  },
  Facebook:  { hasChildren: false, hasAdolescents: false, hasOlderAdults: true,  isClosedEcosystem: true,  highAlgo: true  },
  Twitch:    { hasChildren: false, hasAdolescents: true,  hasOlderAdults: false, isClosedEcosystem: true,  highAlgo: true  },
  Website:   { hasChildren: true,  hasAdolescents: true,  hasOlderAdults: true,  isClosedEcosystem: false, highAlgo: false },
};

function getProfile(platform) {
  return PLATFORM_PROFILES[platform] || PLATFORM_PROFILES.Website;
}

/**
 * Normalize a value 0–max into 0–100.
 */
function norm(val, max) {
  return Math.min(100, Math.max(0, (val / max) * 100));
}

/**
 * Clamp a value between min and max.
 */
function clamp(val, min = 0, max = 100) {
  return Math.min(max, Math.max(min, val));
}

/**
 * Derive a contribution from formal CAS assessment scores (AEA, AIS, SPI).
 * Low scores = platform has unaddressed attentional harms = higher SIA risk.
 * Returns a 0–25 additive contribution.
 */
function assessmentScoreContrib(assessmentScores) {
  if (!assessmentScores) return 0;
  const { aeaTotal, aisTotal, spiTotal } = assessmentScores;
  // Max expected totals for normalization (based on CAS scoring bands)
  const AEA_MAX = 100; const AIS_MAX = 100; const SPI_MAX = 100;
  const aeaNorm = aeaTotal != null ? clamp(norm(aeaTotal, AEA_MAX), 0, 100) : 50;
  const aisNorm = aisTotal != null ? clamp(norm(aisTotal, AIS_MAX), 0, 100) : 50;
  const spiNorm = spiTotal != null ? clamp(norm(spiTotal, SPI_MAX), 0, 100) : 50;
  // Inverse: lower scores = higher concern
  const avgInverse = (clamp(100 - aeaNorm, 0, 100) + clamp(100 - aisNorm, 0, 100) + clamp(100 - spiNorm, 0, 100)) / 3;
  return clamp(avgInverse * 0.25, 0, 25); // max 25-point contribution
}

/**
 * Score a single AIO flag based on platform profile + signals + assessment scores.
 */
function scoreAIOFlag(flagId, api, asmScore, behaviors, crawlerMetrics, platform, assessmentScores) {
  const profile = getProfile(platform);
  const aeaSignals = crawlerMetrics?.aea_signals ?? 0;
  const aisSignals = crawlerMetrics?.ais_signals ?? 0;
  const totalSignals = crawlerMetrics?.total_signals ?? 0;

  // Base pressure contribution — all AIO flags are sensitive to API
  const apiContrib = norm(api, 100) * 0.35;

  // ASM inverse: low ASM = higher risk. ASM ≥ 70 reduces risk.
  const asmInverse = asmScore !== undefined ? clamp(100 - asmScore, 0, 100) * 0.15 : 15;

  // Assessment CAS score contribution — low formal scores increase SIA concern
  const casContrib = assessmentScoreContrib(assessmentScores);

  // Baseline floor — every flag always registers some score
  const baseFloor = 12;

  // Behavior signals: disengagement/withdrawal = system IS causing harm
  const disengaged = behaviors?.includes("disengagement") || behaviors?.includes("withdrawal");
  const behaviorContrib = disengaged ? 20 : (behaviors?.includes("avoidance") ? 10 : 0);

  let flagScore = 0;

  switch (flagId) {
    case "AIO-A1": {
      const platformRelevance = profile.hasAdolescents ? 1.0 : 0.6;
      const signalBoost = clamp(norm(aisSignals, 20) * 0.2, 0, 20);
      const algoBoost = profile.highAlgo ? 15 : 0;
      flagScore = baseFloor + (apiContrib + asmInverse + behaviorContrib + signalBoost + algoBoost + casContrib) * platformRelevance;
      break;
    }
    case "AIO-A2": {
      const platformRelevance = (profile.hasChildren || profile.hasAdolescents) ? 0.9 : 0.5;
      const spiSignals = crawlerMetrics?.spi_signals ?? 0;
      const signalBoost = clamp(norm(spiSignals, 15) * 0.15, 0, 15);
      flagScore = baseFloor + (apiContrib + asmInverse + behaviorContrib + signalBoost + casContrib) * platformRelevance;
      break;
    }
    case "AIO-O1": {
      const platformRelevance = profile.hasOlderAdults ? 1.0 : 0.55;
      const signalBoost = clamp(norm(aeaSignals, 20) * 0.2, 0, 20);
      const densityBoost = totalSignals > 30 ? 15 : totalSignals > 15 ? 8 : 0;
      flagScore = baseFloor + (apiContrib + asmInverse + behaviorContrib + signalBoost + densityBoost + casContrib) * platformRelevance;
      break;
    }
    case "AIO-O2": {
      const platformRelevance = profile.hasOlderAdults ? 1.0 : 0.5;
      const signalBoost = clamp(norm(aeaSignals, 20) * 0.15, 0, 15);
      flagScore = baseFloor + (apiContrib + asmInverse + behaviorContrib + signalBoost + casContrib) * platformRelevance;
      break;
    }
    case "AIO-Y1": {
      const platformRelevance = SOCIAL_PLATFORMS.includes(platform) ? 1.0 : 0.6;
      const algoBoost = profile.highAlgo ? 15 : 0;
      const feedbackBoost = behaviors?.includes("muting") ? 10 : 0;
      flagScore = baseFloor + (apiContrib + asmInverse + algoBoost + feedbackBoost + casContrib) * platformRelevance;
      break;
    }
    default:
      flagScore = baseFloor + apiContrib + asmInverse + casContrib;
  }

  return Math.round(clamp(flagScore, 0, 100));
}

/**
 * Score a single DDIO flag — digital divide indicators.
 */
function scoreDDIOFlag(flagId, api, asmScore, behaviors, crawlerMetrics, platform, assessmentScores) {
  const aeaSignals = crawlerMetrics?.aea_signals ?? 0;
  const spiSignals = crawlerMetrics?.spi_signals ?? 0;
  const totalPages = crawlerMetrics?.pages_crawled ?? 0;

  // Base: API drives attention pressure, not directly DDIO — lower weight
  const apiContrib = norm(api, 100) * 0.25;
  const asmInverse = asmScore !== undefined ? clamp(100 - asmScore, 0, 100) * 0.1 : 10;

  // Assessment CAS score contribution — AEA scores most relevant for DDIO (interface barriers)
  const casContrib = assessmentScores
    ? clamp(assessmentScores.aeaTotal != null ? (100 - clamp(norm(assessmentScores.aeaTotal, 100), 0, 100)) * 0.2 : 10, 0, 20)
    : 0;

  // Website / portal platforms have highest DDIO relevance
  const isWebOrPortal = platform === "Website";
  const portalMultiplier = isWebOrPortal ? 1.0 : 0.65;

  // Baseline floor — every flag always registers some score
  const baseFloor = 10;

  let flagScore = 0;

  switch (flagId) {
    case "DD-1A": {
      const relevance = isWebOrPortal ? 1.0 : 0.6;
      const signalBoost = clamp(norm(aeaSignals, 25) * 0.25, 0, 25);
      const pageBoost = totalPages > 20 ? 15 : totalPages > 5 ? 8 : 0;
      flagScore = baseFloor + (apiContrib + asmInverse + signalBoost + pageBoost + casContrib) * relevance;
      break;
    }
    case "DD-1B": {
      const relevance = SOCIAL_PLATFORMS.includes(platform) ? 1.0 : isWebOrPortal ? 0.7 : 0.6;
      const signalBoost = clamp(norm(aeaSignals, 20) * 0.2, 0, 20);
      flagScore = baseFloor + (apiContrib + asmInverse + signalBoost + casContrib) * relevance;
      break;
    }
    case "DD-1C": {
      const relevance = isWebOrPortal ? 0.8 : 0.6;
      const signalBoost = clamp(norm(aeaSignals, 20) * 0.15, 0, 15);
      flagScore = baseFloor + (apiContrib + asmInverse + signalBoost + casContrib) * relevance;
      break;
    }
    case "DD-2A": {
      const signalBoost = clamp(norm(aeaSignals, 25) * 0.25, 0, 25);
      const complexityBoost = totalPages > 15 ? 12 : 0;
      flagScore = baseFloor + (apiContrib + asmInverse + signalBoost + complexityBoost + casContrib) * portalMultiplier;
      break;
    }
    case "DD-2B": {
      const signalBoost = clamp(norm(aeaSignals, 20) * 0.2, 0, 20);
      flagScore = baseFloor + (apiContrib + asmInverse + signalBoost + casContrib) * portalMultiplier;
      break;
    }
    case "DD-2C": {
      const spiBoost = clamp(norm(spiSignals, 15) * 0.2, 0, 20);
      const signalBoost = clamp(norm(aeaSignals, 20) * 0.15, 0, 15);
      flagScore = baseFloor + (apiContrib + asmInverse + spiBoost + signalBoost + casContrib) * portalMultiplier;
      break;
    }
    case "DD-3A": {
      const spiBoost = clamp(norm(spiSignals, 15) * 0.25, 0, 25);
      const withdrawal = behaviors?.includes("withdrawal") ? 15 : 0;
      flagScore = baseFloor + (apiContrib + asmInverse + spiBoost + withdrawal + casContrib) * portalMultiplier;
      break;
    }
    case "DD-3B": {
      const spiBoost = clamp(norm(spiSignals, 15) * 0.2, 0, 20);
      flagScore = baseFloor + (apiContrib + asmInverse + spiBoost + casContrib) * portalMultiplier;
      break;
    }
    case "DD-3C": {
      const spiBoost = clamp(norm(spiSignals, 15) * 0.2, 0, 20);
      const cascadeBoost = totalPages > 30 ? 15 : totalPages > 10 ? 8 : 0;
      flagScore = baseFloor + (apiContrib + asmInverse + spiBoost + cascadeBoost + casContrib) * portalMultiplier;
      break;
    }
    default:
      flagScore = baseFloor + (apiContrib + asmInverse + casContrib) * portalMultiplier;
  }

  return Math.round(clamp(flagScore, 0, 100));
}

/**
 * Score a single RSIO flag — racialized structural risk.
 */
function scoreRSIOFlag(flagId, api, asmScore, behaviors, crawlerMetrics, platform, assessmentScores) {
  const spiSignals = crawlerMetrics?.spi_signals ?? 0;
  const aeaSignals = crawlerMetrics?.aea_signals ?? 0;
  const totalPages = crawlerMetrics?.pages_crawled ?? 0;

  // RSIO is primarily structural — API and ASM contribute but SPI signals are most relevant
  const apiContrib = norm(api, 100) * 0.2;
  const asmInverse = asmScore !== undefined ? clamp(100 - asmScore, 0, 100) * 0.1 : 10;
  const spiContrib = clamp(norm(spiSignals, 20) * 0.35, 0, 35);
  const withdrawal = behaviors?.includes("withdrawal") ? 15 : behaviors?.includes("disengagement") ? 10 : 0;

  // High API at high pressure = more RSIO concern (automation weighted systems)
  const pressureBoost = api > 60 ? 15 : api > 40 ? 8 : 0;

  // Assessment CAS scores — SPI total is most relevant to RSIO (structural participation indicators)
  const casContrib = assessmentScores
    ? clamp(assessmentScores.spiTotal != null ? (100 - clamp(norm(assessmentScores.spiTotal, 100), 0, 100)) * 0.2 : 10, 0, 20)
    : 0;

  // Baseline floor — every flag always registers some score
  const baseFloor = 10;

  let flagScore = 0;

  switch (flagId) {
    case "RSIO-R1": {
      const relevance = platform === "Website" ? 1.0 : 0.65;
      const densityBoost = totalPages > 20 ? 15 : totalPages > 10 ? 8 : 0;
      flagScore = baseFloor + (apiContrib + asmInverse + spiContrib + withdrawal + densityBoost + casContrib) * relevance;
      break;
    }
    case "RSIO-R2": {
      const algoRelevance = (SOCIAL_PLATFORMS.includes(platform) || platform === "Website") ? 1.0 : 0.7;
      const aeaBoost = clamp(norm(aeaSignals, 20) * 0.15, 0, 15);
      flagScore = baseFloor + (apiContrib + asmInverse + spiContrib + withdrawal + pressureBoost + aeaBoost + casContrib) * algoRelevance;
      break;
    }
    case "RSIO-R3": {
      const relevance = platform === "Website" ? 1.0 : 0.65;
      const aeaBoost = clamp(norm(aeaSignals, 15) * 0.15, 0, 15);
      flagScore = baseFloor + (apiContrib + asmInverse + spiContrib + aeaBoost + casContrib) * relevance;
      break;
    }
    case "RSIO-R4": {
      const relevance = platform === "Website" ? 1.0 : 0.65;
      flagScore = baseFloor + (apiContrib + asmInverse + spiContrib + withdrawal + pressureBoost + casContrib) * relevance;
      break;
    }
    default:
      flagScore = baseFloor + apiContrib + asmInverse + spiContrib + casContrib;
  }

  return Math.round(clamp(flagScore, 0, 100));
}

/**
 * Main export: score ALL SIA flags for a platform.
 *
 * assessmentScores (optional): { aeaTotal, aisTotal, spiTotal } — formal CAS assessment
 * scores from the Score entity. When provided, integrates with platform scoring to
 * ensure consistency across ASM, SIA, and CAS frameworks.
 *
 * Returns:
 *   {
 *     scores: { [flagId]: number (0–100) },
 *     confirmed: { [flagId]: boolean },    // true if score >= CONFIRM_THRESHOLD
 *     severity: { [flagId]: "low"|"moderate"|"high"|"critical" }
 *   }
 */
export function scoreSIAFlags({ platform, api = 0, asmScore, behaviors = [], crawlerMetrics = null, assessmentScores = null }) {
  const scores = {};
  const confirmed = {};
  const severity = {};

  // Derive applicable AIO flags for this platform
  const olderPlatforms = ["Facebook", "YouTube", "X"];
  let aioRelevantCohorts = ["working_age_adults", "young_adults"];
  if (SOCIAL_PLATFORMS.includes(platform)) aioRelevantCohorts = [...aioRelevantCohorts, "children", "adolescents"];
  if (olderPlatforms.includes(platform)) aioRelevantCohorts = [...aioRelevantCohorts, "older_adults"];
  if (platform === "Reddit") aioRelevantCohorts = [...aioRelevantCohorts, "adolescents", "older_adults"];
  if (platform === "Website") aioRelevantCohorts = ["children", "adolescents", "working_age_adults", "young_adults", "older_adults"];

  const applicableAIO = AIO_TRIGGERS.filter((t) => t.cohorts.some((c) => aioRelevantCohorts.includes(c)));

  // Score AIO
  applicableAIO.forEach((flag) => {
    const score = scoreAIOFlag(flag.id, api, asmScore, behaviors, crawlerMetrics, platform, assessmentScores);
    scores[flag.id] = score;
    confirmed[flag.id] = score >= CONFIRM_THRESHOLD;
    severity[flag.id] = getSeverity(score);
  });

  // Score DDIO
  DDIO_FLAGS.forEach((flag) => {
    const score = scoreDDIOFlag(flag.id, api, asmScore, behaviors, crawlerMetrics, platform, assessmentScores);
    scores[flag.id] = score;
    confirmed[flag.id] = score >= CONFIRM_THRESHOLD;
    severity[flag.id] = getSeverity(score);
  });

  // Score RSIO — always score all flags regardless of API level
  RSIO_FLAGS.forEach((flag) => {
    const score = scoreRSIOFlag(flag.id, api, asmScore, behaviors, crawlerMetrics, platform, assessmentScores);
    scores[flag.id] = score;
    confirmed[flag.id] = score >= CONFIRM_THRESHOLD;
    severity[flag.id] = getSeverity(score);
  });

  return { scores, confirmed, severity };
}

export function getSeverity(score) {
  if (score >= 75) return "critical";
  if (score >= 55) return "high";
  if (score >= 35) return "moderate";
  return "low";
}

export const SEVERITY_LABELS = {
  critical: { label: "Critical", color: "text-red-600 dark:text-red-400", bg: "bg-red-100 dark:bg-red-900/40" },
  high:     { label: "High",     color: "text-orange-600 dark:text-orange-400", bg: "bg-orange-100 dark:bg-orange-900/40" },
  moderate: { label: "Moderate", color: "text-yellow-600 dark:text-yellow-400", bg: "bg-yellow-100 dark:bg-yellow-900/40" },
  low:      { label: "Low",      color: "text-slate-500 dark:text-slate-400",   bg: "bg-slate-100 dark:bg-slate-800" },
};