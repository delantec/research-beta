/**
 * SIA Scoring Engine
 * ─────────────────────────────────────────────────────────────────────────────
 * Scores each SIA flag (AIO / DDIO / RSIO) based on:
 *   1. API score (Attention Pressure Index) — quantitative pressure level
 *   2. ASM score — attention regulation quality
 *   3. ASM behaviors — which safeguard behaviors were activated
 *   4. Crawler signals — AEA / AIS / SPI signal counts and detected patterns
 *   5. Platform type — demographic and structural characteristics
 *
 * Each flag gets a score 0–100. Flags scoring >= CONFIRM_THRESHOLD are
 * auto-confirmed. Scores drive severity badges and sort order.
 *
 * Scorers can override any flag confirmation or score at any time.
 */

import { AIO_TRIGGERS, DDIO_FLAGS, RSIO_FLAGS } from "@/lib/siaRegistry";

// Flags scoring at or above this threshold are auto-confirmed
export const CONFIRM_THRESHOLD = 40;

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
 * Score a single AIO flag based on platform profile + signals.
 */
function scoreAIOFlag(flagId, api, asmScore, behaviors, crawlerMetrics, platform) {
  const profile = getProfile(platform);
  const aeaSignals = crawlerMetrics?.aea_signals ?? 0;
  const aisSignals = crawlerMetrics?.ais_signals ?? 0;
  const totalSignals = crawlerMetrics?.total_signals ?? 0;

  // Base pressure contribution — all AIO flags are sensitive to API
  const apiContrib = norm(api, 100) * 0.35;

  // ASM inverse: low ASM = higher risk. ASM ≥ 70 reduces risk.
  const asmInverse = asmScore !== undefined ? clamp(100 - asmScore, 0, 100) * 0.15 : 15;

  // Behavior signals: disengagement/withdrawal = system IS causing harm
  const disengaged = behaviors?.includes("disengagement") || behaviors?.includes("withdrawal");
  const behaviorContrib = disengaged ? 20 : (behaviors?.includes("avoidance") ? 10 : 0);

  let flagScore = 0;

  switch (flagId) {
    case "AIO-A1": {
      // Developmental Pressure — adolescents, urgency language, streaks
      // Relevant: TikTok, Instagram, Threads, X
      const platformRelevance = profile.hasAdolescents ? 1.0 : 0.2;
      // AIS signals = social pressure patterns
      const signalBoost = clamp(norm(aisSignals, 20) * 0.2, 0, 20);
      const algoBoost = profile.highAlgo ? 15 : 0;
      flagScore = (apiContrib + asmInverse + behaviorContrib + signalBoost + algoBoost) * platformRelevance;
      break;
    }
    case "AIO-A2": {
      // Executive Function — children + adolescents, strict deadlines
      // Less relevant to social media, more to Website/portals
      const platformRelevance = (profile.hasChildren || profile.hasAdolescents) ? 0.9 : 0.15;
      // SPI signals = structural compliance patterns
      const spiSignals = crawlerMetrics?.spi_signals ?? 0;
      const signalBoost = clamp(norm(spiSignals, 15) * 0.15, 0, 15);
      flagScore = (apiContrib + asmInverse + behaviorContrib + signalBoost) * platformRelevance;
      break;
    }
    case "AIO-O1": {
      // Memory Load — older adults, dense UI
      // Highly relevant for Facebook, YouTube, government websites
      const platformRelevance = profile.hasOlderAdults ? 1.0 : 0.25;
      // AEA signals = interface complexity patterns
      const signalBoost = clamp(norm(aeaSignals, 20) * 0.2, 0, 20);
      const densityBoost = totalSignals > 30 ? 15 : totalSignals > 15 ? 8 : 0;
      flagScore = (apiContrib + asmInverse + behaviorContrib + signalBoost + densityBoost) * platformRelevance;
      break;
    }
    case "AIO-O2": {
      // Speed Norm — older adults, timed sessions
      const platformRelevance = profile.hasOlderAdults ? 1.0 : 0.2;
      const signalBoost = clamp(norm(aeaSignals, 20) * 0.15, 0, 15);
      flagScore = (apiContrib + asmInverse + behaviorContrib + signalBoost) * platformRelevance;
      break;
    }
    case "AIO-Y1": {
       // Always-On Norm — young adults, continuous alerts
       // High for X, TikTok, Instagram, Threads, Reddit, Twitch, YouTube, Facebook, Bluesky
       const platformRelevance = (platform === "X" || platform === "TikTok" || platform === "Instagram" || platform === "Threads" || platform === "Reddit" || platform === "Twitch" || platform === "YouTube" || platform === "Facebook" || platform === "Bluesky") ? 1.0 : 0.4;
      const algoBoost = profile.highAlgo ? 15 : 0;
      const feedbackBoost = behaviors?.includes("muting") ? 10 : 0; // muting = system IS too loud
      flagScore = (apiContrib + asmInverse + algoBoost + feedbackBoost) * platformRelevance;
      break;
    }
    default:
      flagScore = apiContrib + asmInverse;
  }

  return Math.round(clamp(flagScore, 0, 100));
}

/**
 * Score a single DDIO flag — digital divide indicators.
 */
function scoreDDIOFlag(flagId, api, asmScore, behaviors, crawlerMetrics, platform) {
  const aeaSignals = crawlerMetrics?.aea_signals ?? 0;
  const spiSignals = crawlerMetrics?.spi_signals ?? 0;
  const totalPages = crawlerMetrics?.pages_crawled ?? 0;
  const hasRobots = crawlerMetrics?.has_robots_txt ?? false;
  const hasSitemap = crawlerMetrics?.has_sitemap ?? false;

  // Base: API drives attention pressure, not directly DDIO — lower weight
  const apiContrib = norm(api, 100) * 0.25;
  const asmInverse = asmScore !== undefined ? clamp(100 - asmScore, 0, 100) * 0.1 : 10;

  // Website / portal platforms have highest DDIO relevance
  const isWebOrPortal = platform === "Website";
  const portalMultiplier = isWebOrPortal ? 1.0 : 0.55;

  let flagScore = 0;

  switch (flagId) {
    case "DD-1A": {
      // Digital-Only Access — websites with no offline alternative
      // Highest for Website, irrelevant for social platforms
      const relevance = isWebOrPortal ? 1.0 : 0.3;
      // AEA signals include access-related patterns
      const signalBoost = clamp(norm(aeaSignals, 25) * 0.25, 0, 25);
      // Many pages with no accessibility signals = likely digital-only
      const pageBoost = totalPages > 20 ? 15 : totalPages > 5 ? 8 : 0;
      flagScore = (apiContrib + asmInverse + signalBoost + pageBoost) * relevance;
      break;
    }
    case "DD-1B": {
       // High-Bandwidth — video/real-time platforms
       const videoPlatforms = ["YouTube", "TikTok", "Instagram", "Twitch", "Facebook", "Reddit", "Bluesky"];
       const relevance = videoPlatforms.includes(platform) ? 1.0 : isWebOrPortal ? 0.5 : 0.3;
      const signalBoost = clamp(norm(aeaSignals, 20) * 0.2, 0, 20);
      flagScore = (apiContrib + asmInverse + signalBoost) * relevance;
      break;
    }
    case "DD-1C": {
      // Device Exclusivity
      const relevance = isWebOrPortal ? 0.7 : 0.4;
      const signalBoost = clamp(norm(aeaSignals, 20) * 0.15, 0, 15);
      flagScore = (apiContrib + asmInverse + signalBoost) * relevance;
      break;
    }
    case "DD-2A": {
      // Digital Literacy Assumption — complex flows
      const signalBoost = clamp(norm(aeaSignals, 25) * 0.25, 0, 25);
      const complexityBoost = totalPages > 15 ? 12 : 0;
      flagScore = (apiContrib + asmInverse + signalBoost + complexityBoost) * portalMultiplier;
      break;
    }
    case "DD-2B": {
      // Language Load — dense technical language
      const signalBoost = clamp(norm(aeaSignals, 20) * 0.2, 0, 20);
      flagScore = (apiContrib + asmInverse + signalBoost) * portalMultiplier;
      break;
    }
    case "DD-2C": {
      // Navigation & Memory Burden — multi-step non-persistent
      const spiBoost = clamp(norm(spiSignals, 15) * 0.2, 0, 20);
      const signalBoost = clamp(norm(aeaSignals, 20) * 0.15, 0, 15);
      flagScore = (apiContrib + asmInverse + spiBoost + signalBoost) * portalMultiplier;
      break;
    }
    case "DD-3A": {
      // Penalty-Weighted Design — automatic sanctions
      const spiBoost = clamp(norm(spiSignals, 15) * 0.25, 0, 25);
      const withdrawal = behaviors?.includes("withdrawal") ? 15 : 0;
      flagScore = (apiContrib + asmInverse + spiBoost + withdrawal) * portalMultiplier;
      break;
    }
    case "DD-3B": {
      // Unequal Outcome Realization — resource-dependent benefits
      const spiBoost = clamp(norm(spiSignals, 15) * 0.2, 0, 20);
      flagScore = (apiContrib + asmInverse + spiBoost) * portalMultiplier;
      break;
    }
    case "DD-3C": {
      // Compounding Failure Risk — cascade across systems
      const spiBoost = clamp(norm(spiSignals, 15) * 0.2, 0, 20);
      // Systems with many cross-links (pages > 30) more likely to cascade
      const cascadeBoost = totalPages > 30 ? 15 : totalPages > 10 ? 8 : 0;
      flagScore = (apiContrib + asmInverse + spiBoost + cascadeBoost) * portalMultiplier;
      break;
    }
    default:
      flagScore = (apiContrib + asmInverse) * portalMultiplier;
  }

  return Math.round(clamp(flagScore, 0, 100));
}

/**
 * Score a single RSIO flag — racialized structural risk.
 */
function scoreRSIOFlag(flagId, api, asmScore, behaviors, crawlerMetrics, platform) {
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

  let flagScore = 0;

  switch (flagId) {
    case "RSIO-R1": {
      // Bureaucratic Density — multi-agency layered compliance
      // Highest for Website (gov/institutional portals)
      const relevance = platform === "Website" ? 1.0 : 0.45;
      const densityBoost = totalPages > 20 ? 15 : totalPages > 10 ? 8 : 0;
      flagScore = (apiContrib + asmInverse + spiContrib + withdrawal + densityBoost) * relevance;
      break;
    }
    case "RSIO-R2": {
       // Surveillance-Weighted — monitoring over assistance
       // Relevant for all platforms with algorithmic systems
       const algoRelevance = (platform === "X" || platform === "TikTok" || platform === "Instagram" || platform === "Facebook" || platform === "Reddit" || platform === "Twitch" || platform === "YouTube" || platform === "Website" || platform === "Bluesky" || platform === "Threads") ? 1.0 : 0.6;
      const aeaBoost = clamp(norm(aeaSignals, 20) * 0.15, 0, 15);
      flagScore = (apiContrib + asmInverse + spiContrib + withdrawal + pressureBoost + aeaBoost) * algoRelevance;
      break;
    }
    case "RSIO-R3": {
      // Digital Exclusion Clustering — digital-only in clustered areas
      const relevance = platform === "Website" ? 1.0 : 0.5;
      const aeaBoost = clamp(norm(aeaSignals, 15) * 0.15, 0, 15);
      flagScore = (apiContrib + asmInverse + spiContrib + aeaBoost) * relevance;
      break;
    }
    case "RSIO-R4": {
      // Penalty Concentration — automated penalties with escalation
      const relevance = platform === "Website" ? 1.0 : 0.5;
      flagScore = (apiContrib + asmInverse + spiContrib + withdrawal + pressureBoost) * relevance;
      break;
    }
    default:
      flagScore = apiContrib + asmInverse + spiContrib;
  }

  return Math.round(clamp(flagScore, 0, 100));
}

/**
 * Main export: score ALL SIA flags for a platform.
 *
 * Returns:
 *   {
 *     scores: { [flagId]: number (0–100) },
 *     confirmed: { [flagId]: boolean },    // true if score >= CONFIRM_THRESHOLD
 *     severity: { [flagId]: "low"|"moderate"|"high"|"critical" }
 *   }
 */
export function scoreSIAFlags({ platform, api = 0, asmScore, behaviors = [], crawlerMetrics = null }) {
  const scores = {};
  const confirmed = {};
  const severity = {};

  // Derive applicable AIO flags for this platform
   const youthPlatforms = ["TikTok", "Instagram", "Threads", "Bluesky", "X", "Reddit", "Twitch", "YouTube", "Facebook"];
   const olderPlatforms = ["Facebook", "YouTube", "Reddit", "Bluesky"];
   const allSocialPlatforms = ["TikTok", "Instagram", "Threads", "X", "Reddit", "Twitch", "YouTube", "Facebook", "Bluesky"];
  let aioRelevantCohorts = ["working_age_adults", "young_adults"];
  if (youthPlatforms.includes(platform)) aioRelevantCohorts = [...aioRelevantCohorts, "children", "adolescents"];
  if (olderPlatforms.includes(platform)) aioRelevantCohorts = [...aioRelevantCohorts, "older_adults"];
  if (platform === "Website") aioRelevantCohorts = ["children", "adolescents", "working_age_adults", "young_adults", "older_adults"];

  const applicableAIO = AIO_TRIGGERS.filter((t) => t.cohorts.some((c) => aioRelevantCohorts.includes(c)));

  // Score AIO
  applicableAIO.forEach((flag) => {
    const score = scoreAIOFlag(flag.id, api, asmScore, behaviors, crawlerMetrics, platform);
    scores[flag.id] = score;
    confirmed[flag.id] = score >= CONFIRM_THRESHOLD;
    severity[flag.id] = getSeverity(score);
  });

  // Score DDIO
  DDIO_FLAGS.forEach((flag) => {
    const score = scoreDDIOFlag(flag.id, api, asmScore, behaviors, crawlerMetrics, platform);
    scores[flag.id] = score;
    confirmed[flag.id] = score >= CONFIRM_THRESHOLD;
    severity[flag.id] = getSeverity(score);
  });

  // Score RSIO — only applicable when API >= 30 or ASM low
  const rsioApplicable = api >= 30 || (asmScore !== undefined && asmScore < 50);
  const rsioSet = rsioApplicable ? RSIO_FLAGS : RSIO_FLAGS.slice(0, 2);
  rsioSet.forEach((flag) => {
    const score = scoreRSIOFlag(flag.id, api, asmScore, behaviors, crawlerMetrics, platform);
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