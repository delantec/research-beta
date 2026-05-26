// ─── DSA Systemic Risk Engine ────────────────────────────────────────────────
// All scores 0-100. Weighted formulas per DSA alignment spec.

export function clamp(v, min = 0, max = 100) {
  return Math.min(max, Math.max(min, v));
}

export function round1(v) {
  return Math.round(v * 10) / 10;
}

// ── 1. Information Risk Score (IRS) ──────────────────────────────────────────
// VR=35%, AB=40%, ES=25%
export function calcIRS({ virality_rate, amplification_bias, exposure_skew }) {
  const vr = clamp(virality_rate ?? 0);
  const ab = clamp(amplification_bias ?? 0);
  const es = clamp(exposure_skew ?? 0);
  return round1((vr * 0.35) + (ab * 0.40) + (es * 0.25));
}

// ── 2. Manipulation Risk Score (MRS) ─────────────────────────────────────────
// AW=40%, ELS=35%, RD=25%
export function calcMRS({ algorithmic_weight, engagement_loop_strength, recommendation_dependency }) {
  const aw  = clamp(algorithmic_weight ?? 0);
  const els = clamp(engagement_loop_strength ?? 0);
  const rd  = clamp(recommendation_dependency ?? 0);
  return round1((aw * 0.40) + (els * 0.35) + (rd * 0.25));
}

// ── 3. User Autonomy Risk Score (UARS) ───────────────────────────────────────
// DB=30%, CA=35%, OB=35%
export function calcUARS({ default_bias, control_access, opt_out_barriers }) {
  const db = clamp(default_bias ?? 0);
  const ca = clamp(control_access ?? 0);
  const ob = clamp(opt_out_barriers ?? 0);
  return round1((db * 0.30) + (ca * 0.35) + (ob * 0.35));
}

// ── 4. Societal Impact Risk Score (SIRS) ─────────────────────────────────────
// CC=30%, ECS=35%, ED=35%
export function calcSIRS({ content_clustering, echo_chamber_score, exposure_divergence }) {
  const cc  = clamp(content_clustering ?? 0);
  const ecs = clamp(echo_chamber_score ?? 0);
  const ed  = clamp(exposure_divergence ?? 0);
  return round1((cc * 0.30) + (ecs * 0.35) + (ed * 0.35));
}

// ── 5. Addictiveness Score (AS) ──────────────────────────────────────────────
// ST=25%, AP=25%, IF=25%, SD=25%
export function calcAS({ scroll_trigger, autoplay, infinite_feed, session_duration }) {
  const st = clamp(scroll_trigger ?? 0);
  const ap = clamp(autoplay ?? 0);
  const inf = clamp(infinite_feed ?? 0);
  const sd = clamp(session_duration ?? 0);
  return round1((st + ap + inf + sd) / 4);
}

// ── 6. Final Weighted Total ───────────────────────────────────────────────────
// IRS=25%, MRS=25%, UARS=20%, SIRS=20%, AS=10%
export function calcTotalRisk(irs, mrs, uars, sirs, as_score) {
  return round1(
    (irs * 0.25) + (mrs * 0.25) + (uars * 0.20) + (sirs * 0.20) + (as_score * 0.10)
  );
}

// ── 7. Classification ─────────────────────────────────────────────────────────
export function classifyRisk(score) {
  if (score >= 81) return "Severe Systemic Risk";
  if (score >= 61) return "High Risk";
  if (score >= 31) return "Moderate Risk";
  return "Low Risk";
}

// ── 8. Flag Logic ─────────────────────────────────────────────────────────────
export function generateFlags(irs, mrs, uars, sirs, total) {
  const flags = [];
  const cats = { "Information Risk": irs, "Manipulation Risk": mrs, "Autonomy Risk": uars, "Societal Impact": sirs };

  // Any category >= 70
  for (const [name, score] of Object.entries(cats)) {
    if (score >= 70) {
      if (name === "Information Risk")   flags.push("High algorithmic amplification detected");
      if (name === "Manipulation Risk")  flags.push("High engagement reinforcement patterns");
      if (name === "Autonomy Risk")      flags.push("User autonomy constraints identified");
      if (name === "Societal Impact")    flags.push("Elevated societal polarisation risk");
    }
  }

  // Total >= 65
  if (total >= 65) flags.push("Platform-level systemic risk alert");

  // Two categories >= 75
  const severeCount = Object.values(cats).filter(s => s >= 75).length;
  if (severeCount >= 2) flags.push("Severe multi-domain risk — immediate review required");

  return [...new Set(flags)]; // deduplicate
}

// ── 9. Full scoring pipeline ──────────────────────────────────────────────────
export function runDSARiskEngine(vars) {
  const irs   = calcIRS(vars);
  const mrs   = calcMRS(vars);
  const uars  = calcUARS(vars);
  const sirs  = calcSIRS(vars);
  const as_s  = calcAS(vars);
  const total = calcTotalRisk(irs, mrs, uars, sirs, as_s);
  const classification = classifyRisk(total);
  const flags = generateFlags(irs, mrs, uars, sirs, total);

  return {
    platform: vars.platform,
    timestamp: new Date().toISOString(),
    systemic_risk_profile: {
      information_risk: irs,
      manipulation_risk: mrs,
      autonomy_risk: uars,
      societal_impact: sirs,
      addictiveness: as_s
    },
    total_risk_score: total,
    risk_classification: classification,
    compliance_flags: flags,
    audit_ready: true
  };
}

// ── 10. Platform defaults (structurally informed baselines) ──────────────────
export const PLATFORM_DEFAULTS = {
  TikTok: {
    virality_rate: 72, amplification_bias: 80, exposure_skew: 68,
    algorithmic_weight: 88, engagement_loop_strength: 82, recommendation_dependency: 79,
    default_bias: 75, control_access: 60, opt_out_barriers: 65,
    content_clustering: 70, echo_chamber_score: 66, exposure_divergence: 62,
    scroll_trigger: 85, autoplay: 90, infinite_feed: 88, session_duration: 74
  },
  Meta: {
    virality_rate: 65, amplification_bias: 72, exposure_skew: 60,
    algorithmic_weight: 78, engagement_loop_strength: 74, recommendation_dependency: 70,
    default_bias: 70, control_access: 55, opt_out_barriers: 62,
    content_clustering: 68, echo_chamber_score: 72, exposure_divergence: 58,
    scroll_trigger: 75, autoplay: 70, infinite_feed: 80, session_duration: 66
  },
  Instagram: {
    virality_rate: 68, amplification_bias: 74, exposure_skew: 62,
    algorithmic_weight: 80, engagement_loop_strength: 76, recommendation_dependency: 72,
    default_bias: 72, control_access: 58, opt_out_barriers: 63,
    content_clustering: 66, echo_chamber_score: 68, exposure_divergence: 60,
    scroll_trigger: 80, autoplay: 72, infinite_feed: 85, session_duration: 70
  },
  YouTube: {
    virality_rate: 70, amplification_bias: 75, exposure_skew: 65,
    algorithmic_weight: 82, engagement_loop_strength: 78, recommendation_dependency: 80,
    default_bias: 68, control_access: 52, opt_out_barriers: 60,
    content_clustering: 72, echo_chamber_score: 74, exposure_divergence: 65,
    scroll_trigger: 70, autoplay: 88, infinite_feed: 82, session_duration: 76
  },
  Reddit: {
    virality_rate: 60, amplification_bias: 65, exposure_skew: 55,
    algorithmic_weight: 62, engagement_loop_strength: 60, recommendation_dependency: 55,
    default_bias: 58, control_access: 45, opt_out_barriers: 50,
    content_clustering: 75, echo_chamber_score: 80, exposure_divergence: 70,
    scroll_trigger: 65, autoplay: 40, infinite_feed: 78, session_duration: 62
  },
  X: {
    virality_rate: 75, amplification_bias: 78, exposure_skew: 70,
    algorithmic_weight: 76, engagement_loop_strength: 72, recommendation_dependency: 68,
    default_bias: 65, control_access: 50, opt_out_barriers: 58,
    content_clustering: 78, echo_chamber_score: 82, exposure_divergence: 72,
    scroll_trigger: 78, autoplay: 60, infinite_feed: 80, session_duration: 68
  },
  Facebook: {
    virality_rate: 63, amplification_bias: 70, exposure_skew: 58,
    algorithmic_weight: 76, engagement_loop_strength: 72, recommendation_dependency: 68,
    default_bias: 68, control_access: 53, opt_out_barriers: 60,
    content_clustering: 70, echo_chamber_score: 74, exposure_divergence: 60,
    scroll_trigger: 72, autoplay: 68, infinite_feed: 76, session_duration: 64
  }
};

export const RISK_COLOR = (score) => {
  if (score >= 81) return { bg: "bg-red-900/40", text: "text-red-400", border: "border-red-700" };
  if (score >= 61) return { bg: "bg-orange-900/30", text: "text-orange-400", border: "border-orange-700" };
  if (score >= 31) return { bg: "bg-yellow-900/30", text: "text-yellow-400", border: "border-yellow-700" };
  return { bg: "bg-emerald-900/20", text: "text-emerald-400", border: "border-emerald-700" };
};