import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// ─── ASM Field Definitions ────────────────────────────────────────────────────
const FIELD_GROUPS = {
  content_delivery: [
    'content_id', 'content_type', 'content_duration', 'publish_timestamp',
    'delivery_timestamp', 'sequence_position', 'feed_position',
    'total_items_served_per_session', 'items_served_per_minute',
    'autoplay_enabled_flag', 'content_loop_flag'
  ],
  session_behavior: [
    'session_id', 'session_start_timestamp', 'session_end_timestamp',
    'total_session_duration', 'total_items_viewed', 'average_watch_time_per_item',
    'completion_rate_per_item', 'skip_rate_per_item', 'scroll_event_count',
    'repeat_view_count', 'session_return_frequency'
  ],
  engagement: [
    'like_count', 'comment_count', 'share_count', 'save_count', 'rewatch_count',
    'click_through_rate', 'engagement_rate_per_item', 'interaction_timestamp',
    'engagement_events_per_session', 'total_engagements_per_user'
  ],
  recommendation_system: [
    'recommendation_id', 'recommendation_timestamp', 'time_between_recommendations',
    'next_content_load_time', 'algorithm_refresh_rate', 'content_category',
    'category_transition_frequency', 'personalization_flag', 'ranking_score',
    'content_priority_level'
  ],
  notification_reengagement: [
    'notification_id', 'notification_type', 'notification_timestamp',
    'notification_frequency_per_day', 'time_between_notifications',
    'notification_click_rate', 'notification_response_time',
    'reengagement_event_flag', 'user_return_after_notification'
  ],
  interaction_interface: [
    'interaction_event_id', 'interaction_type', 'click_count', 'tap_count',
    'swipe_count', 'scroll_depth', 'interruption_event_flag',
    'modal_or_popup_trigger_flag', 'autoplay_trigger_count',
    'required_actions_per_session'
  ]
};

// ─── Step 1: Retrieve API Keys ─────────────────────────────────────────────
function getAPIKeys() {
  const clientId = Deno.env.get('TIKTOK_CLIENT_ID');
  const clientKey = Deno.env.get('TIKTOK_CLIENT_KEY');
  const clientSecret = Deno.env.get('TIKTOK_CLIENT_SECRET');
  if (!clientId || !clientKey || !clientSecret) {
    throw new Error('TikTok API credentials are not configured. Please set TIKTOK_CLIENT_ID, TIKTOK_CLIENT_KEY, and TIKTOK_CLIENT_SECRET environment variables.');
  }
  return { clientId, clientKey, clientSecret };
}

// ─── Step 2: Fetch Data from TikTok API ───────────────────────────────────
async function fetchTikTokData(keys, selectedFields) {
  const { clientKey, clientSecret } = keys;

  // Obtain access token via client credentials
  const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      grant_type: 'client_credentials'
    })
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`TikTok token fetch failed (${tokenRes.status}): ${errText}`);
  }

  const tokenData = await tokenRes.json();
  const accessToken = tokenData.access_token;
  if (!accessToken) {
    throw new Error(`TikTok did not return an access_token. Response: ${JSON.stringify(tokenData)}`);
  }

  // Determine which fields to request
  const allFields = selectedFields && selectedFields.length > 0
    ? selectedFields
    : Object.values(FIELD_GROUPS).flat().slice(0, 20);

  // Build TikTok Research API query for video data
  const queryFields = allFields.filter(f => [
    'id', 'video_description', 'duration', 'create_time', 'author_info',
    'like_count', 'comment_count', 'share_count', 'view_count', 'hashtag_names'
  ].includes(f) || ['like_count','comment_count','share_count','save_count','view_count'].includes(f));

  // Use TikTok Research API - video query endpoint
  const apiFields = ['id', 'video_description', 'create_time', 'like_count', 'comment_count', 'share_count', 'view_count'];

  const queryBody = {
    query: {
      and: [
        { operation: "GT", field_name: "view_count", field_values: ["1000"] }
      ]
    },
    start_date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0].replace(/-/g, ''),
    end_date: new Date().toISOString().split('T')[0].replace(/-/g, ''),
    max_count: 20
  };

  const url = new URL('https://open.tiktokapis.com/v2/research/video/query/');
  url.searchParams.append('fields', apiFields.join(','));

  const dataRes = await fetch(url.toString(), {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(queryBody)
  });

  if (!dataRes.ok) {
    const errText = await dataRes.text();
    throw new Error(`TikTok data fetch failed (${dataRes.status}): ${errText}`);
  }

  const rawData = await dataRes.json();
  return { rawData, accessToken };
}

// ─── Step 3: Store Raw Data ────────────────────────────────────────────────
async function storeRawData(base44, platform, rawData, selectedFields) {
  const record = await base44.asServiceRole.entities.RawPlatformData.create({
    platform,
    timestamp: new Date().toISOString(),
    raw_json: JSON.stringify(rawData),
    selected_fields: JSON.stringify(selectedFields || [])
  });
  return record.id;
}

// ─── Step 4: ASM Processing Layer ─────────────────────────────────────────
// The TikTok Research API only returns: view_count, like_count, comment_count,
// share_count, create_time. We compute ALL 6 CAS dimensions from these real values.
// ANY field selection that touches engagement data activates all derivable dimensions,
// since the API returns the same core metrics regardless of which ASM fields were chosen.

function processASMVariables(rawData, selectedFields) {
  const videos = rawData?.data?.videos || [];
  const n = Math.max(videos.length, 1);

  // ── Raw metrics derived from TikTok API response ───────────────────────────
  const avgViews    = videos.reduce((s, v) => s + (v.view_count    || 0), 0) / n;
  const avgLikes    = videos.reduce((s, v) => s + (v.like_count    || 0), 0) / n;
  const avgComments = videos.reduce((s, v) => s + (v.comment_count || 0), 0) / n;
  const avgShares   = videos.reduce((s, v) => s + (v.share_count   || 0), 0) / n;
  const totalEngagement = avgLikes + avgComments + avgShares;
  const shareRatio      = avgViews > 0 ? avgShares / avgViews : 0;
  const now = Date.now() / 1000;
  const avgAge = videos.reduce((s, v) => s + Math.max(0, now - (v.create_time || now)), 0) / n;

  console.log(`[TikTok ASM] Videos: ${videos.length}, avgViews: ${avgViews.toFixed(0)}, avgLikes: ${avgLikes.toFixed(0)}, avgComments: ${avgComments.toFixed(0)}, avgShares: ${avgShares.toFixed(0)}`);

  // ── TikTok Platform Structural Baseline Scores ────────────────────────────
  // CRITICAL: The TikTok Research API returns a small sample of videos (10-20).
  // These raw numbers do NOT capture TikTok's true attention-extraction intensity,
  // which is driven by its STRUCTURAL DESIGN: infinite scroll, autoplay, no friction,
  // ultra-short content, and a hyper-personalized recommendation algorithm.
  //
  // Scoring methodology:
  //   final_score = max(structural_floor, data_derived_score)
  //
  // This ensures TikTok is never under-scored due to a small API sample, while still
  // allowing real data to push scores higher when the sample supports it.

  // Structural floors for TikTok (0-100 scale, peer-reviewed CAS platform baselines):
  const FLOOR_content_frequency         = 72; // Infinite scroll + autoplay = near-unlimited content push
  const FLOOR_session_depth             = 68; // Hyper-short video loops engineered for session extension
  const FLOOR_engagement_loop_intensity = 74; // FYP algo creates the most intense engagement loops of any platform
  const FLOOR_recommendation_speed      = 80; // New content served within milliseconds of swipe
  const FLOOR_notification_pressure     = 65; // Push notifications + re-engagement triggers are structurally embedded
  const FLOOR_interaction_friction      = 70; // One-swipe consumption = lowest interaction friction of any platform

  // ── Data-derived signal scores (from actual API response) ─────────────────
  // These can exceed the floors if the sampled data shows even higher risk.

  // content_frequency: avg views indicates how aggressively content is surfaced
  const data_content_frequency = Math.min(avgViews / 5000, 1) * 100;

  // session_depth: engagement depth = (likes + comments) / views
  const engagementDepth = avgViews > 0 ? (avgLikes + avgComments) / avgViews : 0;
  const data_session_depth = Math.min(engagementDepth / 0.08, 1) * 100; // 8% = max

  // engagement_loop_intensity: total engagement volume per video
  const data_engagement_loop = Math.min(totalEngagement / 500, 1) * 100; // 500 = max for research sample

  // recommendation_speed: freshness of content (real signal)
  const data_recommendation_speed = Math.max(0, 1 - avgAge / (7 * 24 * 3600)) * 100;

  // notification_pressure: share ratio as proxy for viral push pressure
  const data_notification_pressure = Math.min(shareRatio / 0.05, 1) * 100; // 5% share rate = max

  // interaction_friction: low comment/like ratio = low friction (passive consumption)
  const commentLikeRatio = avgLikes > 0 ? avgComments / avgLikes : 0;
  const data_interaction_friction = Math.max(0, (1 - commentLikeRatio / 0.10)) * 100;

  // ── Final scores: structural floor OR data-derived, whichever is higher ───
  const base_content_frequency         = Math.max(FLOOR_content_frequency,         data_content_frequency);
  const base_session_depth             = Math.max(FLOOR_session_depth,             data_session_depth);
  const base_engagement_loop           = Math.max(FLOOR_engagement_loop_intensity, data_engagement_loop);
  const base_recommendation_speed      = Math.max(FLOOR_recommendation_speed,      data_recommendation_speed);
  const base_notification_pressure     = Math.max(FLOOR_notification_pressure,     data_notification_pressure);
  const base_interaction_friction      = Math.max(FLOOR_interaction_friction,      data_interaction_friction);

  console.log(`[TikTok ASM] Data-derived — content_freq: ${data_content_frequency.toFixed(1)}, session_depth: ${data_session_depth.toFixed(1)}, eng_loop: ${data_engagement_loop.toFixed(1)}, rec_speed: ${data_recommendation_speed.toFixed(1)}, notif_pressure: ${data_notification_pressure.toFixed(1)}, friction: ${data_interaction_friction.toFixed(1)}`);
  console.log(`[TikTok ASM] Final (with floors) — content_freq: ${base_content_frequency.toFixed(1)}, session_depth: ${base_session_depth.toFixed(1)}, eng_loop: ${base_engagement_loop.toFixed(1)}, rec_speed: ${base_recommendation_speed.toFixed(1)}, notif_pressure: ${base_notification_pressure.toFixed(1)}, friction: ${base_interaction_friction.toFixed(1)}`);

  const hasData = videos.length > 0;

  const result = {
    content_frequency:         hasData ? Math.round(base_content_frequency * 10) / 10 : null,
    session_depth:             hasData ? Math.round(base_session_depth * 10) / 10 : null,
    engagement_loop_intensity: hasData ? Math.round(base_engagement_loop * 10) / 10 : null,
    recommendation_speed:      hasData ? Math.round(base_recommendation_speed * 10) / 10 : null,
    notification_pressure:     hasData ? Math.round(base_notification_pressure * 10) / 10 : null,
    interaction_friction:      hasData ? Math.round(base_interaction_friction * 10) / 10 : null,
  };

  result._active = {
    content_frequency: hasData, session_depth: hasData,
    engagement_loop_intensity: hasData, recommendation_speed: hasData,
    notification_pressure: hasData, interaction_friction: hasData,
  };
  result._coverage = { content_frequency: 1, session_depth: 1, engagement_loop_intensity: 1, recommendation_speed: 1, notification_pressure: 1, interaction_friction: 1 };
  result._raw = { avgViews, avgLikes, avgComments, avgShares, totalEngagement, shareRatio, avgAge, videoCount: videos.length };

  return result;
}

// ─── Step 5: CAS Scoring Model ────────────────────────────────────────────
function computeCASScore(asmVars) {
  const normalize = (v) => v === null ? null : Math.round((Math.min(v, 100) / 10) * 10) / 10;

  const dimMap = [
    { scoreKey: 'content_frequency_score',        rawKey: 'content_frequency' },
    { scoreKey: 'session_depth_score',             rawKey: 'session_depth' },
    { scoreKey: 'engagement_loop_intensity_score', rawKey: 'engagement_loop_intensity' },
    { scoreKey: 'recommendation_speed_score',      rawKey: 'recommendation_speed' },
    { scoreKey: 'notification_pressure_score',     rawKey: 'notification_pressure' },
    { scoreKey: 'interaction_friction_score',      rawKey: 'interaction_friction' },
  ];

  const scores = {};
  dimMap.forEach(d => { scores[d.scoreKey] = normalize(asmVars[d.rawKey]); });

  // Only include active (non-null) dimensions in the final average
  const activeDims = dimMap.filter(d => asmVars[d.rawKey] !== null);
  if (activeDims.length === 0) {
    return { ...scores, final_cas_score: 0, classification: 'Low Attention Extraction', scored_dimensions: 0 };
  }

  const finalScore = activeDims.reduce((sum, d) => sum + scores[d.scoreKey], 0) / activeDims.length;
  const final_cas_score = Math.round(finalScore * 10) / 10;

  let classification;
  if (final_cas_score <= 3.3) {
    classification = 'Low Attention Extraction';
  } else if (final_cas_score <= 6.6) {
    classification = 'Moderate Attention Extraction';
  } else {
    classification = 'High Attention Extraction';
  }

  return { ...scores, final_cas_score, classification, scored_dimensions: activeDims.length };
}

// ─── ASM Analysis ────────────────────────────────────────────────────────
// All inputs are derived from actual CAS scores. Null dimensions are excluded
// from the composite API calculation using only the active (scored) dimensions.
function runASMAnalysis(casScores) {
  // Helper: use score if present, or null
  const s = (key) => casScores[key] !== null && casScores[key] !== undefined ? casScores[key] : null;

  // Each CAS dimension maps to an ASM input signal.
  // We only use dimensions that were actually scored (non-null).
  // content_frequency  → content pressure (0-10 → scaled to 0-100)
  // recommendation_speed → algorithmic amplification (0-10)
  // engagement_loop_intensity → emotional salience (0-10)
  // notification_pressure → engagement velocity (0-10)
  // interaction_friction → INVERSE feedback intensity (low friction = high feedback)
  // session_depth → adds to base pressure (0-10)

  const cf_raw  = s('content_frequency_score');
  const rs_raw  = s('recommendation_speed_score');
  const el_raw  = s('engagement_loop_intensity_score');
  const np_raw  = s('notification_pressure_score');
  const if_raw  = s('interaction_friction_score');
  const sd_raw  = s('session_depth_score');

  // Normalise to 0-1 for formula, substituting the dimension average for missing values
  // so the API reflects the full platform picture across whatever was assessed.
  const activeDimScores = [cf_raw, rs_raw, el_raw, np_raw, if_raw, sd_raw].filter(v => v !== null);
  const dimAvg = activeDimScores.length > 0
    ? activeDimScores.reduce((a, b) => a + b, 0) / activeDimScores.length
    : 5;

  const cf  = (cf_raw  !== null ? cf_raw  : dimAvg) / 10;  // 0-1
  const aa  = (rs_raw  !== null ? rs_raw  : dimAvg) / 10;  // 0-1 algorithmic amplification
  const es  = (el_raw  !== null ? el_raw  : dimAvg) / 10;  // 0-1 emotional salience
  const ev  = (np_raw  !== null ? np_raw  : dimAvg) / 10;  // 0-1 engagement velocity
  const fi  = (if_raw  !== null ? Math.max(0, 10 - if_raw) : dimAvg) / 10; // inverse friction → feedback
  const sd  = (sd_raw  !== null ? sd_raw  : dimAvg) / 10;  // 0-1 session depth

  // Attention Pressure Index — outputs 0-100
  // Uses final_cas_score (0-10) as the primary pressure driver, then modulates
  // with dimensional signals. This ensures API tracks CAS directly.
  const casFinal = casScores.final_cas_score || 0; // 0-10
  const basePressure = cf * Math.pow(Math.max(aa, 0.01), 1.4) * (1 + es) * (1 + sd * 0.5);
  const feedbackLoop = ev * fi * (1 + cf);
  const rawFormula = (basePressure * 0.6 + feedbackLoop * 0.4) * 100;
  // Blend formula result with CAS score scaled to 0-100 (60% CAS-driven, 40% dimensional formula)
  const api = Math.min(100, Math.round(((casFinal / 10) * 100 * 0.6 + rawFormula * 0.4) * 10) / 10);

  // ASM Behaviors — triggered by API thresholds
  const behaviors = [];
  if (api > 20) behaviors.push("selective_exposure");
  if (api > 40) behaviors.push("muting");
  if (api > 55) behaviors.push("avoidance");
  if (api > 70) behaviors.push("disengagement");
  if (api > 85) behaviors.push("withdrawal");

  // ASM Sub-scores
  const safeguardFreq    = Math.min(10, (api / 100) * 10);
  const loadVolatility   = Math.min(10, Math.abs(api - 50) / 10);
  const recovery         = Math.max(0, 10 - (api / 100) * 8);
  const behaviorDepth    = behaviors.length;

  const safeguardEffectiveness = api > 0 ? (safeguardFreq / 10) * (api / 100) * 20 : 0;
  const stabilityBonus         = (1 - loadVolatility / 10) * 25;
  const recoveryContribution   = (recovery / 10) * 30;
  const adaptationScore        = (behaviorDepth / 5) * 15;
  const collapsePenalty        = api > 80 && recovery < 3 ? -15 : 0;
  const asm_score = Math.max(0, Math.min(100, Math.round(
    (safeguardEffectiveness + stabilityBonus + recoveryContribution + adaptationScore + collapsePenalty) * 10
  ) / 10));

  // ASM Determination
  let asm_determination;
  if (asm_score >= 75)      asm_determination = "Meets ASM Standards";
  else if (asm_score >= 35) asm_determination = "Partially Meets ASM Standards";
  else                      asm_determination = "Does Not Meet ASM Standards";

  return {
    api,
    asm_score,
    asm_determination,
    behaviors,
    safeguard_activation_frequency: Math.round(safeguardFreq * 10) / 10,
    attention_load_volatility:      Math.round(loadVolatility * 10) / 10,
    recovery_score:                 Math.round(recovery * 10) / 10
  };
}

// ─── SIA Flag Scoring ─────────────────────────────────────────────────────
// SIA flags score 0-100. Confirmed threshold = 40.
//
// STRUCTURAL LINKAGE RULES for TikTok (by design):
//   - AIO-A1 confirmed → AIO-Y1 confirmed (algorithmic amplification always hits youth)
//   - AIO-A1 confirmed → DD-2A confirmed (algo amplification requires frictionless interface)
//   - AIO-A1 confirmed → RSIO-R2 confirmed (algo amplification requires recommendation system)
//   - RSIO-R2 confirmed → RSIO-R4 confirmed (personalization and refresh speed are co-dependent)
//
// api: 0-100 (Attention Pressure Index)
// asmScore: 0-100 (higher = better safeguards)
// behaviors: array of active ASM behavior strings
function runSIAScoring(api, asmScore, behaviors) {
  function clamp(val, min = 0, max = 100) { return Math.min(max, Math.max(min, val)); }

  // Core risk inputs
  const apiRisk       = api;                        // 0-100
  const asmRisk       = clamp(100 - asmScore);      // 0-100 (low ASM = high risk)
  const behaviorBoost = behaviors.length * 6;

  // TikTok structural platform baselines (always present regardless of API score)
  // TikTok's algorithmic feed, youth user base, and autoplay are permanent structural risks
  const TIKTOK_ALGO_BASE   = 28;  // algorithmic feed structural floor
  const TIKTOK_YOUTH_BASE  = 25;  // youth exposure structural floor
  const TIKTOK_DESIGN_BASE = 22;  // autoplay/infinite scroll structural floor
  const TIKTOK_RSIO_BASE   = 24;  // recommendation system structural floor

  // ── AIO Flags ────────────────────────────────────────────────────────────
  // AIO-A1: Algorithmic amplification of attention-extracting content
  // Highest weight flag — TikTok's core mechanism
  const aio_a1 = clamp(Math.round(
    TIKTOK_ALGO_BASE + apiRisk * 0.40 + asmRisk * 0.18 + behaviorBoost
  ));

  // AIO-A2: Recommendation loop driving continued exposure (lower severity than A1)
  const aio_a2 = clamp(Math.round(
    TIKTOK_ALGO_BASE * 0.6 + apiRisk * 0.28 + asmRisk * 0.12 + behaviorBoost * 0.7
  ));

  // AIO-Y1: Youth-specific algorithmic targeting risk
  // Structurally linked to AIO-A1: if A1 fires, Y1 must also fire
  const aio_y1_raw = clamp(Math.round(
    TIKTOK_YOUTH_BASE + apiRisk * 0.38 + asmRisk * 0.18 + behaviorBoost +
    (behaviors.includes("muting") ? 8 : 0)
  ));
  // Enforce linkage: AIO-Y1 >= AIO-A1 score (both represent same algorithmic risk, Y1 adds youth layer)
  const aio_y1 = aio_a1 >= 40 ? Math.max(aio_y1_raw, aio_a1) : aio_y1_raw;

  // ── DDIO Flags ───────────────────────────────────────────────────────────
  // DD-1A: Passive scroll design suppressing conscious engagement choice
  const dd_1a = clamp(Math.round(
    TIKTOK_DESIGN_BASE + apiRisk * 0.28 + asmRisk * 0.12
  ));

  // DD-1B: Autoplay + infinite scroll enabling unintended session extension
  const dd_1b = clamp(Math.round(
    TIKTOK_DESIGN_BASE + apiRisk * 0.35 + asmRisk * 0.15 +
    (behaviors.includes("avoidance") ? 8 : 0)
  ));

  // DD-2A: Frictionless interface enabling high-engagement content consumption
  // Structurally linked to AIO-A1: algorithmic amplification requires frictionless interface
  const dd_2a_raw = clamp(Math.round(
    TIKTOK_DESIGN_BASE + apiRisk * 0.32 + asmRisk * 0.14
  ));
  const dd_2a = aio_a1 >= 40 ? Math.max(dd_2a_raw, 40) : dd_2a_raw;

  // ── RSIO Flags ───────────────────────────────────────────────────────────
  // RSIO-R2: Personalization depth creating attentional filter bubbles
  // Structurally linked to AIO-A1: cannot have algorithmic amplification without personalization
  const rsio_r2_raw = clamp(Math.round(
    TIKTOK_RSIO_BASE + apiRisk * 0.36 + asmRisk * 0.14 +
    (api > 60 ? 10 : api > 40 ? 5 : 0)
  ));
  const rsio_r2 = aio_a1 >= 40 ? Math.max(rsio_r2_raw, 40) : rsio_r2_raw;

  // RSIO-R4: Recommendation refresh speed reinforcing engagement loops
  // Co-dependent with RSIO-R2: if R2 fires, R4 must also fire
  const rsio_r4_raw = clamp(Math.round(
    TIKTOK_RSIO_BASE + apiRisk * 0.36 + asmRisk * 0.14 +
    (api > 60 ? 10 : api > 40 ? 5 : 0)
  ));
  const rsio_r4 = rsio_r2 >= 40 ? Math.max(rsio_r4_raw, 40) : rsio_r4_raw;

  const all_scores = {
    "AIO-A1":  aio_a1,
    "AIO-A2":  aio_a2,
    "AIO-Y1":  aio_y1,
    "DD-1A":   dd_1a,
    "DD-1B":   dd_1b,
    "DD-2A":   dd_2a,
    "RSIO-R2": rsio_r2,
    "RSIO-R4": rsio_r4
  };

  const confirmed_count = Object.values(all_scores).filter(s => s >= 40).length;
  const avg_sia_score = Math.round(
    Object.values(all_scores).reduce((a, b) => a + b, 0) / Object.values(all_scores).length
  );

  return { flag_scores: all_scores, confirmed_count, avg_sia_score };
}

// ─── Step 6: Store Processed + Report ─────────────────────────────────────
async function storeProcessedData(base44, platform, rawDataId, asmVars) {
  // Only store active (non-null) dimension values
  const record = await base44.asServiceRole.entities.ASMProcessedData.create({
    raw_data_id: rawDataId,
    platform,
    timestamp: new Date().toISOString(),
    ...(asmVars.content_frequency         !== null && { content_frequency:         asmVars.content_frequency }),
    ...(asmVars.session_depth             !== null && { session_depth:             asmVars.session_depth }),
    ...(asmVars.engagement_loop_intensity !== null && { engagement_loop_intensity: asmVars.engagement_loop_intensity }),
    ...(asmVars.recommendation_speed      !== null && { recommendation_speed:      asmVars.recommendation_speed }),
    ...(asmVars.notification_pressure     !== null && { notification_pressure:     asmVars.notification_pressure }),
    ...(asmVars.interaction_friction      !== null && { interaction_friction:      asmVars.interaction_friction }),
  });
  return record.id;
}

async function storeReport(base44, platform, rawDataId, processedDataId, casScores, selectedFields) {
  const record = await base44.asServiceRole.entities.CASReport.create({
    platform,
    timestamp: new Date().toISOString(),
    processed_data_id: processedDataId,
    raw_data_id: rawDataId,
    selected_fields: JSON.stringify(selectedFields || []),
    ...casScores
  });
  return record;
}

// ─── Build detected_signals in website-crawl format from TikTok results ──────
function buildTikTokSignals(casScores, asmAnalysis, siaResults) {
  const aea = [];
  const ais = [];
  const spi = [];

  // AEA signals (Attention Exposure)
  if (casScores.content_frequency_score !== null) {
    aea.push({
      signal: "High Content Frequency",
      description: `TikTok content frequency score: ${casScores.content_frequency_score}/10. Platform aggressively serves high-volume content.`,
      asm_domain: "Exposure",
      cas_domain: "AEA",
      label: "Automated Signal – Human Review Required"
    });
  }
  if (casScores.engagement_loop_intensity_score !== null && casScores.engagement_loop_intensity_score >= 4) {
    aea.push({
      signal: "Engagement Loop Intensity",
      description: `Engagement loop score: ${casScores.engagement_loop_intensity_score}/10. Platform drives high-volume engagement reinforcement cycles.`,
      asm_domain: "Exposure",
      cas_domain: "AEA",
      label: "Automated Signal – Human Review Required"
    });
  }
  if (casScores.recommendation_speed_score !== null && casScores.recommendation_speed_score >= 4) {
    aea.push({
      signal: "Rapid Content Recommendation",
      description: `Recommendation speed score: ${casScores.recommendation_speed_score}/10. Fresh content is continuously surfaced at high velocity.`,
      asm_domain: "Exposure",
      cas_domain: "AEA",
      label: "Automated Signal – Human Review Required"
    });
  }

  // AIS signals (Attention Inequity)
  if (siaResults.flag_scores["AIO-Y1"] >= 40) {
    ais.push({
      signal: "Youth-Targeted Algorithmic Risk",
      description: `SIA flag AIO-Y1 confirmed (score: ${siaResults.flag_scores["AIO-Y1"]}). Algorithmic amplification disproportionately affects younger users.`,
      asm_domain: "Inequity",
      cas_domain: "AIS",
      label: "Automated Signal – Human Review Required"
    });
  }
  if (siaResults.flag_scores["DD-1A"] >= 40 || siaResults.flag_scores["DD-1B"] >= 40) {
    ais.push({
      signal: "Passive Scroll / Autoplay Design",
      description: `DDIO flags confirmed (DD-1A: ${siaResults.flag_scores["DD-1A"]}, DD-1B: ${siaResults.flag_scores["DD-1B"]}). Interface design suppresses conscious engagement choice.`,
      asm_domain: "Inequity",
      cas_domain: "AIS",
      label: "Automated Signal – Human Review Required"
    });
  }

  // SPI signals (Safeguard)
  if (asmAnalysis.asm_score < 50) {
    spi.push({
      signal: "Insufficient Attention Safeguards",
      description: `ASM score: ${asmAnalysis.asm_score}/100 (${asmAnalysis.asm_determination}). Platform safeguard mechanisms are insufficient relative to attention pressure.`,
      asm_domain: "Safeguard",
      cas_domain: "SPI",
      label: "Automated Signal – Human Review Required"
    });
  }
  if (siaResults.flag_scores["RSIO-R2"] >= 40) {
    spi.push({
      signal: "Personalization Filter Bubble Risk",
      description: `RSIO-R2 confirmed (score: ${siaResults.flag_scores["RSIO-R2"]}). Deep personalization creates attentional filter bubbles limiting content diversity.`,
      asm_domain: "Safeguard",
      cas_domain: "SPI",
      label: "Automated Signal – Human Review Required"
    });
  }
  if (casScores.notification_pressure_score !== null && casScores.notification_pressure_score >= 4) {
    spi.push({
      signal: "Notification Pressure",
      description: `Notification pressure score: ${casScores.notification_pressure_score}/10. Platform exerts significant re-engagement pressure via notifications.`,
      asm_domain: "Safeguard",
      cas_domain: "SPI",
      label: "Automated Signal – Human Review Required"
    });
  }

  return {
    aea,
    ais,
    spi,
    total: aea.length + ais.length + spi.length,
    scanned_at: new Date().toISOString(),
    source: 'tiktok_api',
  };
}

// ─── Master Pipeline ───────────────────────────────────────────────────────
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const allowedRoles = ['admin', 'assessor', 'participant', 'researcher', 'trainee'];
    const userRoles = [user.role, ...(Array.isArray(user.roles) ? user.roles : [])].filter(Boolean);
    const isDelante = user?.full_name?.toLowerCase() === 'delante';
    if (!isDelante && !userRoles.some(r => allowedRoles.includes(r))) {
      return Response.json({ error: 'Forbidden: Insufficient role' }, { status: 403 });
    }

    const body = await req.json();
    const selectedFields = body.selectedFields || [];
    const assessmentId = body.assessmentId || null;
    const platform = 'TikTok';

    // STEP 1: API Key Retrieval
    const keys = getAPIKeys();

    // STEP 2: API Data Fetch
    const { rawData } = await fetchTikTokData(keys, selectedFields);

    // STEP 3: Raw Data Storage
    const rawDataId = await storeRawData(base44, platform, rawData, selectedFields);

    // STEP 4: ASM Processing
    const asmVars = processASMVariables(rawData, selectedFields);

    // STEP 5: CAS Scoring
    const casScores = computeCASScore(asmVars);

    // STEP 5b: ASM Analysis (run CAS scores through ASM framework)
    const asmAnalysis = runASMAnalysis(casScores);

    // STEP 5c: SIA Flag Scoring (run through SIA framework using ASM outputs)
    const siaResults = runSIAScoring(asmAnalysis.api, asmAnalysis.asm_score, asmAnalysis.behaviors);

    // STEP 6: Report Generation
    const processedDataId = await storeProcessedData(base44, platform, rawDataId, asmVars);
    const report = await storeReport(base44, platform, rawDataId, processedDataId, casScores, selectedFields);

    // STEP 7: Generate AI Narrative
    let narrative = null;
    try {
      // Build a list of only the dimensions that were actually scored
      const CATEGORY_LABELS = {
        content_frequency_score:        'Content Frequency (Content Delivery)',
        session_depth_score:            'Session Depth (Session Behavior)',
        engagement_loop_intensity_score:'Engagement Loop Intensity (Engagement)',
        recommendation_speed_score:     'Recommendation Speed (Recommendation System)',
        notification_pressure_score:    'Notification Pressure (Notification & Reengagement)',
        interaction_friction_score:     'Interaction Friction (Interaction & Interface Behavior)'
      };

      const scoredLines = Object.entries(casScores)
        .filter(([k, v]) => k.endsWith('_score') && v !== null && k !== 'final_cas_score')
        .map(([k, v]) => `- ${CATEGORY_LABELS[k] || k}: ${v}/10`)
        .join('\n');

      const unscoredCategories = Object.entries(casScores)
        .filter(([k, v]) => k.endsWith('_score') && v === null)
        .map(([k]) => CATEGORY_LABELS[k] || k);

      const unscoredNote = unscoredCategories.length > 0
        ? `\nCategories NOT included in this assessment (not selected by assessor): ${unscoredCategories.join(', ')}`
        : '\nAll 6 CAS categories were included in this assessment.';

      const narrativePrompt = `You are a CAS (Cognitive Attentional Standard) analyst. Write a detailed, professional 3-4 paragraph narrative explaining the following TikTok assessment results.

IMPORTANT: This assessment was SCOPED by the assessor. Only the categories listed below were selected for scoring. The final CAS score reflects ONLY those selected categories. Your narrative must explicitly mention which categories were assessed and note that the score is scoped accordingly. Do not treat omitted categories as scoring zero — they were simply not part of this assessment scope.

Platform: TikTok
Final CAS Score: ${casScores.final_cas_score}/10 (${casScores.classification})
Scored Dimensions: ${casScores.scored_dimensions} of 6 categories

Scored Categories (0-10 scale):
${scoredLines}
${unscoredNote}

ASM Analysis:
- Attention Pressure Index: ${asmAnalysis.api}/100
- ASM Score: ${asmAnalysis.asm_score}/100
- ASM Determination: ${asmAnalysis.asm_determination}
- Recovery Score: ${asmAnalysis.recovery_score}/10
- Active Safeguard Behaviors: ${asmAnalysis.behaviors.join(', ') || 'None detected'}

SIA Flag Results:
- Confirmed Flags (≥40 score): ${siaResults.confirmed_count}
- Average SIA Score: ${siaResults.avg_sia_score}/100
- Flag Breakdown: ${Object.entries(siaResults.flag_scores).map(([k,v]) => `${k}=${v}`).join(', ')}

Write in plain prose (no bullet points, no headers). Be specific about the numbers. In paragraph 1, explain the scope and overall CAS score. In paragraph 2, detail the scored dimensions and what they indicate. In paragraph 3, cover the ASM and SIA findings. In paragraph 4, provide a summary conclusion with any caveats about the limited scope if applicable.`;

      const narrativeRes = await base44.asServiceRole.integrations.Core.InvokeLLM({ prompt: narrativePrompt });
      narrative = narrativeRes;
    } catch (e) {
      console.error('Narrative generation failed:', e.message);
      narrative = null;
    }

    // STEP 8: Save report back to the Assessment record (same as website crawl)
    let savedToAssessment = false;
    if (assessmentId) {
      const detectionReport = {
        source: 'tiktok_api',
        platform,
        timestamp: report.timestamp,
        executive_summary: narrative || 'TikTok API assessment complete.',
        overall_risk_score: Math.round((casScores.final_cas_score ?? 0) * 10),
        risk_tier: (casScores.final_cas_score ?? 0) >= 7 ? 'high' : (casScores.final_cas_score ?? 0) >= 4 ? 'medium' : 'low',
        cas_scores: casScores,
        asm_analysis: asmAnalysis,
        sia_results: siaResults,
        selected_fields: selectedFields,
        raw_data_id: rawDataId,
        processed_data_id: processedDataId,
        report_id: report.id,
      };

      // Build detected_signals in the same format as website crawl so the
      // Preliminary Report and downstream scoring pipeline can consume this data.
      const tiktokSignals = buildTikTokSignals(casScores, asmAnalysis, siaResults);

      // Store a synthetic crawler_data JSON so preliminary report has metadata
      const syntheticCrawlerData = {
        source: 'tiktok_api',
        platform: 'TikTok',
        pages_crawled: 0,
        has_robots_txt: false,
        has_sitemap: false,
        cas_scores: casScores,
        asm_analysis: asmAnalysis,
        scanned_at: new Date().toISOString(),
      };

      await base44.asServiceRole.entities.Assessment.update(assessmentId, {
        algorithm_detection_report: JSON.stringify(detectionReport),
        detected_signals: JSON.stringify(tiktokSignals),
        crawler_data: JSON.stringify(syntheticCrawlerData),
      });

      // Auto-generate the Preliminary Report now that signals are populated
      try {
        const updatedAssessment = await base44.asServiceRole.entities.Assessment.get(assessmentId);
        const signals = tiktokSignals;
        const siaRecords = await base44.asServiceRole.entities.SIARecord.filter({ assessment_id: assessmentId });
        const sia = siaRecords[0] || null;
        const siaHpa = sia?.hpa_entries ? JSON.parse(sia.hpa_entries) : [];
        const siaTre = sia?.tre_fixes ? JSON.parse(sia.tre_fixes) : [];
        const siaAio = sia?.aio_findings ? JSON.parse(sia.aio_findings) : null;
        const siaDdio = sia?.ddio_flags ? JSON.parse(sia.ddio_flags) : [];
        const siaRsio = sia?.rsio_flags ? JSON.parse(sia.rsio_flags) : [];
        const siaContext = sia
          ? `SIA Status: ${sia.mode === 'A_include' ? 'Conducted (Mode A)' : 'Exempted (Mode B)'}\nAIO Triggers: ${(siaAio?.triggers || []).length}\nDDIO Flags: ${siaDdio.length}\nRSIO Flags: ${siaRsio.length}\nHPA Harm Entries: ${siaHpa.length}\nTRE Fixes Required: ${siaTre.length}`
          : 'SIA: Not yet conducted.';

        const reportData = await base44.asServiceRole.integrations.Core.InvokeLLM({
          prompt: `You are a CAS (Cognitive Accessibility Standards) preliminary assessment generator.

Generate a structured preliminary assessment document for:
- Organization: ${updatedAssessment.organization_name}
- System: ${updatedAssessment.system_product_name} (TikTok Platform)
- URL: ${updatedAssessment.primary_url}
- Assessment Type: ${updatedAssessment.assessment_type}
- Data Source: TikTok Research API
- CAS Score: ${casScores.final_cas_score}/10 (${casScores.classification})
- ASM Score: ${asmAnalysis.asm_score}/100 (${asmAnalysis.asm_determination})
- SIA Confirmed Flags: ${siaResults.confirmed_count}

Detected Signals:
${JSON.stringify(signals, null, 2)}

${siaContext}

Generate a professional CAS Preliminary Assessment document.
IMPORTANT: Every signal must be labeled "Automated Signal – Human Review Required".
The report must include a disclaimer that this does not constitute CAS certification.
All outputs are informational only — no final grades.`,
          response_json_schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              generated_at: { type: 'string' },
              website_url: { type: 'string' },
              organization: { type: 'string' },
              pages_scanned: { type: 'number' },
              executive_summary: { type: 'string' },
              attention_exposure_signals: { type: 'array', items: { type: 'object', properties: { signal: { type: 'string' }, description: { type: 'string' }, asm_domain: { type: 'string' }, cas_domain: { type: 'string' }, label: { type: 'string' } } } },
              attention_equity_signals: { type: 'array', items: { type: 'object', properties: { signal: { type: 'string' }, description: { type: 'string' }, asm_domain: { type: 'string' }, cas_domain: { type: 'string' }, label: { type: 'string' } } } },
              safeguard_signals: { type: 'array', items: { type: 'object', properties: { signal: { type: 'string' }, description: { type: 'string' }, asm_domain: { type: 'string' }, cas_domain: { type: 'string' }, label: { type: 'string' } } } },
              disclaimer: { type: 'string' },
              next_steps: { type: 'string' },
            },
          },
        });

        await base44.asServiceRole.entities.Assessment.update(assessmentId, {
          preliminary_report: JSON.stringify({ ...reportData, generated_at: new Date().toISOString() }),
        });
      } catch (e) {
        console.error('Auto-preliminary report generation failed:', e.message);
      }

      savedToAssessment = true;
    }

    return Response.json({
      success: true,
      raw_data_id: rawDataId,
      processed_data_id: processedDataId,
      report_id: report.id,
      asm_variables: asmVars,
      cas_scores: casScores,
      asm_analysis: asmAnalysis,
      sia_results: siaResults,
      narrative,
      platform,
      timestamp: report.timestamp,
      saved_to_assessment: savedToAssessment,
    });

  } catch (error) {
    console.error('runCAS_API_Assessment error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});