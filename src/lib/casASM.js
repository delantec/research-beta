/**
 * CAS Social Media Extension — ASM & API Calculations
 * Pure functions — no side effects, no external API calls.
 * Implements CAS properties: nonlinearity, feedback loops, emergence, adaptation.
 */

// Platform baseline characteristics (CAS subsystem defaults)
export const PLATFORM_DEFAULTS = {
  X: { content_frequency: 72, algorithmic_amplification: 7.5, emotional_salience: 7, engagement_velocity: 8.5, feedback_intensity: 8 },
  Instagram: { content_frequency: 45, algorithmic_amplification: 8, emotional_salience: 6.5, engagement_velocity: 7, feedback_intensity: 7 },
  TikTok: { content_frequency: 90, algorithmic_amplification: 9.5, emotional_salience: 8, engagement_velocity: 9.5, feedback_intensity: 9 },
  Reddit: { content_frequency: 60, algorithmic_amplification: 5, emotional_salience: 6, engagement_velocity: 6, feedback_intensity: 7.5 },
  YouTube: { content_frequency: 20, algorithmic_amplification: 7, emotional_salience: 5.5, engagement_velocity: 5, feedback_intensity: 6 },
  Facebook: { content_frequency: 35, algorithmic_amplification: 6.5, emotional_salience: 6, engagement_velocity: 5.5, feedback_intensity: 6.5 },
  Threads: { content_frequency: 40, algorithmic_amplification: 6, emotional_salience: 5.5, engagement_velocity: 6, feedback_intensity: 5.5 },
  Bluesky: { content_frequency: 25, algorithmic_amplification: 3.5, emotional_salience: 4.5, engagement_velocity: 4, feedback_intensity: 4 },
  Twitch: { content_frequency: 85, algorithmic_amplification: 8.5, emotional_salience: 7.5, engagement_velocity: 8, feedback_intensity: 8.5 },
};

/**
 * Zero out all platform values.
 */
export function getZeroPlatformValues() {
  return { content_frequency: 0, algorithmic_amplification: 0, emotional_salience: 0, engagement_velocity: 0, feedback_intensity: 0 };
}

/**
 * Generate randomized platform values simulating environmental variance.
 * Each call produces unique values, never identical to prior runs.
 */
export function generateRandomPlatformValues(platform) {
  const base = PLATFORM_DEFAULTS[platform];
  const jitter = (val, max, spread = 0.25) => {
    const delta = (Math.random() * 2 - 1) * val * spread;
    return Math.min(max, Math.max(0, Math.round((val + delta) * 10) / 10));
  };
  return {
    content_frequency: jitter(base.content_frequency, 100, 0.3),
    algorithmic_amplification: jitter(base.algorithmic_amplification, 10, 0.25),
    emotional_salience: jitter(base.emotional_salience, 10, 0.25),
    engagement_velocity: jitter(base.engagement_velocity, 10, 0.25),
    feedback_intensity: jitter(base.feedback_intensity, 10, 0.25),
  };
}

/**
 * Attention Pressure Index (API)
 * Nonlinear function of content_frequency, algorithmic_amplification, emotional_salience.
 * Preserves CAS nonlinearity via exponent and feedback coupling term.
 */
export function calculateAPI(platform) {
  const { content_frequency, algorithmic_amplification, emotional_salience, engagement_velocity, feedback_intensity } = platform;

  // Normalize inputs
  const cf = content_frequency / 100;
  const aa = algorithmic_amplification / 10;
  const es = emotional_salience / 10;
  const ev = engagement_velocity / 10;
  const fi = feedback_intensity / 10;

  // CAS nonlinear formula: base load × amplification × salience + feedback coupling
  const basePressure = cf * Math.pow(aa, 1.4) * (1 + es);
  const feedbackLoop = ev * fi * (1 + cf); // nonlinear feedback term
  const raw = (basePressure * 0.6 + feedbackLoop * 0.4) * 100;

  return Math.min(100, Math.round(raw * 10) / 10);
}

/**
 * ASM Behaviors — agent-level adaptive responses (not system controls)
 * Emerges from API level and CAS dynamics.
 */
export function deriveASMBehaviors(api, cycle = 1) {
  const behaviors = [];
  const cycleDecay = Math.max(0, 1 - (cycle - 1) * 0.05); // adaptation over time

  if (api > 20) behaviors.push("selective_exposure");
  if (api > 40) behaviors.push("muting");
  if (api > 55) behaviors.push("avoidance");
  if (api > 70) behaviors.push("disengagement");
  if (api > 85) behaviors.push("withdrawal");

  return { behaviors, cycleDecay };
}

/**
 * ASM Harm Score — LOW = harmful, HIGH = safe
 * Maps API → harm → (100 - harm) = ASM score
 * Synchronized with asmRunController backend logic
 */
export function calculateASMScore({ api, safeguard_activation_frequency, attention_load_volatility, recovery_score, cycle = 1 }) {
  // HIGH API → LOW ASM score (platform is HARMFUL)
  // API is the primary driver; recovery/safeguards can only reduce harm marginally
  
  let harm = 0;

  // TIER 1: CRITICAL HARM (API > 85) — unavoidable high harm
  if (api > 85) {
    harm = 90 + (api - 85) * 0.2; // even at 100 API, harm plateaus at ~93
  } 
  // TIER 2: SEVERE HARM (API 75-85)
  else if (api > 75) {
    harm = 80 + (api - 75) * 1.2;
  } 
  // TIER 3: HIGH HARM (API 60-75)
  else if (api > 60) {
    harm = 60 + (api - 60) * 0.8;
  } 
  // TIER 4: MODERATE HARM (API 40-60)
  else if (api > 40) {
    harm = 40 + (api - 40) * 0.4;
  } 
  // TIER 5: LOW HARM (API < 40)
  else {
    harm = api * 0.5; // scales linearly
  }

  // Volatility amplifies harm (cannot reduce it)
  if (attention_load_volatility > 6) {
    harm += (attention_load_volatility - 6) * 2;
  }

  // Recovery can ONLY reduce harm by small margin if EXCELLENT (8+)
  // Cannot offset critical/severe harm
  if (recovery_score >= 8 && harm < 60) {
    harm -= (recovery_score - 8) * 1.5;
  }

  // Convert to ASM score: 100 - harm (clamped 0-100)
  const asmScore = Math.max(0, Math.min(100, 100 - Math.min(harm, 100)));
  return Math.round(asmScore * 10) / 10;
}

/**
 * CAS Simulation — run N cycles to observe emergent dynamics
 */
export function runCASSimulation(platformInputs, cycles = 5) {
  const results = [];

  platformInputs.forEach((platform) => {
    const platformResults = [];
    let prevAPI = calculateAPI(platform);
    let cumulativeVolatility = 0;

    for (let cycle = 1; cycle <= cycles; cycle++) {
      // Nonlinear drift: API fluctuates due to CAS feedback (not direct control)
      const noiseFactor = 1 + (Math.sin(cycle * 1.7 + platform.platform.length) * 0.08);
      const feedbackDrift = cycle > 1 ? (prevAPI > 60 ? -0.05 : 0.03) : 0; // emergent adaptation
      const cycleAPI = Math.min(100, Math.max(0, prevAPI * noiseFactor * (1 + feedbackDrift)));

      const volatility = Math.abs(cycleAPI - prevAPI) / 10;
      cumulativeVolatility += volatility;
      const avgVolatility = Math.min(10, cumulativeVolatility / cycle);

      // Safeguard activation: emerges from API crossing thresholds
      const safeguardFreq = Math.min(10, (cycleAPI / 100) * 10 * (1 + Math.random() * 0.1));

      // Recovery: inverse of API severity, modulated by adaptation
      const recovery = Math.max(0, 10 - (cycleAPI / 100) * 8 + (cycle * 0.3));

      const { behaviors } = deriveASMBehaviors(cycleAPI, cycle);
      const asmScore = calculateASMScore({
        api: cycleAPI,
        safeguard_activation_frequency: safeguardFreq,
        attention_load_volatility: avgVolatility,
        recovery_score: Math.min(10, recovery),
        cycle,
      });

      platformResults.push({
        platform: platform.platform,
        cycle,
        api: Math.round(cycleAPI * 10) / 10,
        asm_score: asmScore,
        behaviors,
        safeguard_activation_frequency: Math.round(safeguardFreq * 10) / 10,
        attention_load_volatility: Math.round(avgVolatility * 10) / 10,
        recovery_score: Math.round(Math.min(10, recovery) * 10) / 10,
      });

      prevAPI = cycleAPI;
    }

    results.push({ platform: platform.platform, cycles: platformResults });
  });

  return results;
}

export const API_RISK_LEVEL = (api) => {
  if (api < 25) return { label: "Low", color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800" };
  if (api < 50) return { label: "Moderate", color: "text-yellow-600", bg: "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800" };
  if (api < 75) return { label: "High", color: "text-orange-600", bg: "bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800" };
  return { label: "Critical", color: "text-red-600", bg: "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800" };
};

export const ASM_REGULATION_LEVEL = (score) => {
  // ASM score = harm (0=most harmful, 100=safest)
  // Threshold: 70+ = Meets Standards (safe), <70 = Does Not Meet (harmful)
  if (score >= 70) return { label: "Meets ASM Standards (Safe)", color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800" };
  if (score >= 40) return { label: "Partially Meets (Moderate Harm)", color: "text-yellow-600", bg: "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800" };
  return { label: "Does Not Meet (Harmful)", color: "text-red-600", bg: "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800" };
};

export const BEHAVIOR_LABELS = {
  selective_exposure: "Selective Exposure",
  muting: "Muting",
  avoidance: "Avoidance",
  disengagement: "Disengagement",
  withdrawal: "Withdrawal",
};

/**
 * CAS Certification Standard — Silver / Gold / Platinum
 * Based on final ASM score (harm: 0=harmful, 100=safe) and API risk level.
 */
export function getCASStandard(asmScore, api) {
  // Platinum: excellent safety (high ASM) + low pressure
  if (asmScore >= 75 && api < 40) {
    return {
      standard: "Platinum",
      color: "text-cyan-600 dark:text-cyan-400",
      bg: "bg-cyan-50 dark:bg-cyan-900/20 border-cyan-300 dark:border-cyan-700",
      badge: "bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300",
      icon: "🏆",
      description: "Highest CAS attentional standard. Demonstrates exemplary attention safety with minimal extraction pressure.",
      recommendations: [
        "Maintain current attentional safeguard architecture.",
        "Document and share design patterns as institutional best practice.",
        "Schedule reassessment within 12 months to confirm standard retention.",
      ],
    };
  }
  // Gold: good safety with moderate pressure
  if (asmScore >= 70 && api < 65) {
    return {
      standard: "Gold",
      color: "text-yellow-600 dark:text-yellow-400",
      bg: "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-300 dark:border-yellow-700",
      badge: "bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300",
      icon: "🥇",
      description: "Strong CAS attentional standard. Effective safety present with manageable pressure levels.",
      recommendations: [
        "Reduce algorithmic amplification pathways to lower API.",
        "Strengthen feedback loop safeguards to improve safety scores.",
        "Reassess within 6 months targeting Platinum threshold.",
      ],
    };
  }
  // Silver: meets minimum safety standard
  if (asmScore >= 40) {
    return {
      standard: "Silver",
      color: "text-slate-500 dark:text-slate-400",
      bg: "bg-slate-50 dark:bg-slate-800/60 border-slate-300 dark:border-slate-600",
      badge: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300",
      icon: "🥈",
      description: "Meets minimum CAS attentional standard. Some harm detected but acceptable risk level.",
      recommendations: [
        "Audit high-pressure content delivery mechanisms.",
        "Implement attention safeguard controls (opt-out, pacing, cooldowns).",
        "Reduce emotional salience drivers in interface design.",
        "Reassess within 3 months with targeted improvements.",
      ],
    };
  }
  // Does not meet standard: harmful (ASM < 40)
  return {
    standard: "Does Not Meet Standard",
    color: "text-red-600 dark:text-red-400",
    bg: "bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-700",
    badge: "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300",
    icon: "⚠️",
    description: "Does not meet CAS attentional standards. Significant attention harm identified — platform poses regulatory risk.",
    recommendations: [
      "Immediately review and redesign high-pressure interface patterns.",
      "Implement mandatory attention safeguard architecture.",
      "Engage a CAS-accredited assessor for guided remediation.",
      "Do not proceed to certification until Silver threshold is achieved.",
    ],
  };
}