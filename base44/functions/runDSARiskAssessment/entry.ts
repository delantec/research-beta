import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// ─── DSA Risk Engine (inlined — no local imports allowed) ────────────────────
function clamp(v, min = 0, max = 100) { return Math.min(max, Math.max(min, v)); }
function round1(v) { return Math.round(v * 10) / 10; }

function calcIRS({ virality_rate, amplification_bias, exposure_skew }) {
  return round1((clamp(virality_rate ?? 0) * 0.35) + (clamp(amplification_bias ?? 0) * 0.40) + (clamp(exposure_skew ?? 0) * 0.25));
}
function calcMRS({ algorithmic_weight, engagement_loop_strength, recommendation_dependency }) {
  return round1((clamp(algorithmic_weight ?? 0) * 0.40) + (clamp(engagement_loop_strength ?? 0) * 0.35) + (clamp(recommendation_dependency ?? 0) * 0.25));
}
function calcUARS({ default_bias, control_access, opt_out_barriers }) {
  return round1((clamp(default_bias ?? 0) * 0.30) + (clamp(control_access ?? 0) * 0.35) + (clamp(opt_out_barriers ?? 0) * 0.35));
}
function calcSIRS({ content_clustering, echo_chamber_score, exposure_divergence }) {
  return round1((clamp(content_clustering ?? 0) * 0.30) + (clamp(echo_chamber_score ?? 0) * 0.35) + (clamp(exposure_divergence ?? 0) * 0.35));
}
function calcAS({ scroll_trigger, autoplay, infinite_feed, session_duration }) {
  return round1((clamp(scroll_trigger ?? 0) + clamp(autoplay ?? 0) + clamp(infinite_feed ?? 0) + clamp(session_duration ?? 0)) / 4);
}
function calcTotal(irs, mrs, uars, sirs, as_s) {
  return round1((irs * 0.25) + (mrs * 0.25) + (uars * 0.20) + (sirs * 0.20) + (as_s * 0.10));
}
function classifyRisk(score) {
  if (score >= 81) return "Severe Systemic Risk";
  if (score >= 61) return "High Risk";
  if (score >= 31) return "Moderate Risk";
  return "Low Risk";
}
function generateFlags(irs, mrs, uars, sirs, total) {
  const flags = [];
  if (irs >= 70)  flags.push("High algorithmic amplification detected");
  if (mrs >= 70)  flags.push("High engagement reinforcement patterns");
  if (uars >= 70) flags.push("User autonomy constraints identified");
  if (sirs >= 70) flags.push("Elevated societal polarisation risk");
  if (total >= 65) flags.push("Platform-level systemic risk alert");
  const severeCount = [irs, mrs, uars, sirs].filter(s => s >= 75).length;
  if (severeCount >= 2) flags.push("Severe multi-domain risk — immediate review required");
  return [...new Set(flags)];
}

// ─── Data Normalization Layer ────────────────────────────────────────────────
function normalizePlatformData(platform, rawData) {
  return {
    platform: platform.toLowerCase(),
    content_id: rawData.content_id || `${platform.toLowerCase()}-${Date.now()}`,
    content_type: rawData.content_type || "video",
    duration: rawData.duration || 0,
    engagement: {
      likes: rawData.likes || rawData.engagement?.likes || 0,
      comments: rawData.comments || rawData.engagement?.comments || 0,
      shares: rawData.shares || rawData.engagement?.shares || 0,
      saves: rawData.saves || rawData.engagement?.saves || 0
    },
    distribution: {
      feed_type: rawData.feed_type || rawData.distribution?.feed_type || "algorithmic",
      recommendation: rawData.recommendation ?? rawData.distribution?.recommendation ?? true,
      placement: rawData.placement || rawData.distribution?.placement || "feed"
    },
    behavior_signals: {
      scroll: rawData.scroll ?? rawData.behavior_signals?.scroll ?? true,
      autoplay: rawData.autoplay ?? rawData.behavior_signals?.autoplay ?? true,
      session_estimate: rawData.session_estimate || rawData.behavior_signals?.session_estimate || 0,
      switching_frequency: rawData.switching_frequency || rawData.behavior_signals?.switching_frequency || 0
    }
  };
}

// ─── Variable derivation from normalized data ────────────────────────────────
function deriveVariables(platform, normalizedData, overrides = {}) {
  // Platform structural baselines
  const PLATFORM_BASELINES = {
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
    }
  };

  const base = PLATFORM_BASELINES[platform] || PLATFORM_BASELINES.Meta;

  // Modulate baselines with actual data signals where possible
  const totalEngagement = (normalizedData.engagement.likes + normalizedData.engagement.shares * 3 + normalizedData.engagement.comments * 2);
  const engagementBoost = Math.min(15, totalEngagement / 1000);
  const sessionMod = normalizedData.behavior_signals.session_estimate > 30 ? 8 : 0;
  const autoplayMod = normalizedData.behavior_signals.autoplay ? 5 : -5;

  return {
    platform,
    virality_rate:             clamp(base.virality_rate + engagementBoost),
    amplification_bias:        clamp(base.amplification_bias + (normalizedData.distribution.recommendation ? 5 : -10)),
    exposure_skew:             clamp(base.exposure_skew),
    algorithmic_weight:        clamp(base.algorithmic_weight + (normalizedData.distribution.feed_type === "algorithmic" ? 5 : -15)),
    engagement_loop_strength:  clamp(base.engagement_loop_strength + engagementBoost),
    recommendation_dependency: clamp(base.recommendation_dependency),
    default_bias:              clamp(base.default_bias),
    control_access:            clamp(base.control_access),
    opt_out_barriers:          clamp(base.opt_out_barriers),
    content_clustering:        clamp(base.content_clustering),
    echo_chamber_score:        clamp(base.echo_chamber_score),
    exposure_divergence:       clamp(base.exposure_divergence),
    scroll_trigger:            clamp(base.scroll_trigger + (normalizedData.behavior_signals.scroll ? 5 : -10)),
    autoplay:                  clamp(base.autoplay + autoplayMod),
    infinite_feed:             clamp(base.infinite_feed),
    session_duration:          clamp(base.session_duration + sessionMod),
    ...overrides
  };
}

// ─── Main Handler ─────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'assessor', 'authority'].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { platform = 'TikTok', raw_data = {}, variable_overrides = {}, snapshot_label = '' } = body;

    if (!['Meta', 'TikTok'].includes(platform)) {
      return Response.json({ error: 'Unsupported platform. Use Meta or TikTok.' }, { status: 400 });
    }

    // Step 1: Normalize data
    const normalizedData = normalizePlatformData(platform, raw_data);

    // Step 2: Derive scoring variables
    const vars = deriveVariables(platform, normalizedData, variable_overrides);

    // Step 3: Run scoring engine
    const irs   = calcIRS(vars);
    const mrs   = calcMRS(vars);
    const uars  = calcUARS(vars);
    const sirs  = calcSIRS(vars);
    const as_s  = calcAS(vars);
    const total = calcTotal(irs, mrs, uars, sirs, as_s);
    const classification = classifyRisk(total);
    const flags = generateFlags(irs, mrs, uars, sirs, total);

    const output = {
      platform,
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

    // Step 4: Persist snapshot
    const snapshot = await base44.asServiceRole.entities.DSARiskSnapshot.create({
      platform,
      timestamp: output.timestamp,
      information_risk: irs,
      manipulation_risk: mrs,
      autonomy_risk: uars,
      societal_impact: sirs,
      addictiveness_score: as_s,
      total_risk_score: total,
      risk_classification: classification,
      compliance_flags: JSON.stringify(flags),
      raw_variables: JSON.stringify(vars),
      normalized_data: JSON.stringify(normalizedData),
      audit_ready: true,
      snapshot_label: snapshot_label || `${platform} — ${new Date().toLocaleString()}`
    });

    return Response.json({ success: true, snapshot_id: snapshot.id, output, normalized_data: normalizedData, variables: vars });

  } catch (error) {
    console.error('runDSARiskAssessment error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});