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
// Each ASM dimension is driven only by fields the user actually selected.
// If a group has 0 selected fields its dimension gets a neutral mid-range baseline
// so it doesn't artificially suppress or inflate the score.

function processASMVariables(rawData, selectedFields) {
  const videos = rawData?.data?.videos || [];
  const n = videos.length || 1;
  const sf = new Set(selectedFields || []);

  // Helper: how many fields from a group were selected (0-1 coverage ratio)
  function coverage(groupName) {
    const group = FIELD_GROUPS[groupName] || [];
    if (group.length === 0) return 0;
    const selected = group.filter(f => sf.has(f)).length;
    return selected / group.length;
  }

  // ── Raw metrics from API data ──────────────────────────────────────────────
  const avgViews    = videos.reduce((s, v) => s + (v.view_count    || 0), 0) / n;
  const avgLikes    = videos.reduce((s, v) => s + (v.like_count    || 0), 0) / n;
  const avgComments = videos.reduce((s, v) => s + (v.comment_count || 0), 0) / n;
  const avgShares   = videos.reduce((s, v) => s + (v.share_count   || 0), 0) / n;
  const avgDuration = videos.reduce((s, v) => s + (v.duration      || 0), 0) / n;
  const totalEngagement = avgLikes + avgComments + avgShares;
  const engagementRate  = avgViews > 0 ? totalEngagement / avgViews : 0;

  const now = Date.now() / 1000;
  const avgAge = videos.reduce((s, v) => s + Math.max(0, now - (v.create_time || now)), 0) / n;

  // ── Coverage weights per dimension ────────────────────────────────────────
  const cvContent  = coverage('content_delivery');       // drives content_frequency
  const cvSession  = coverage('session_behavior');       // drives session_depth
  const cvEngage   = coverage('engagement');             // drives engagement_loop_intensity
  const cvRec      = coverage('recommendation_system');  // drives recommendation_speed
  const cvNotif    = coverage('notification_reengagement'); // drives notification_pressure
  const cvInteract = coverage('interaction_interface'); // drives interaction_friction (inverse)

  // ── Base scores from API data (0-100) ─────────────────────────────────────
  const base_content_frequency       = Math.min(avgViews / 100000, 1) * 100;
  const base_session_depth           = Math.min(avgDuration / 300, 1) * 100;
  const base_engagement_loop         = Math.min(totalEngagement / 50000, 1) * 100;
  const base_recommendation_speed    = Math.max(0, 1 - avgAge / (7 * 24 * 3600)) * 100;
  const base_notification_pressure   = Math.min(engagementRate * 200, 100);
  const shareRatio = avgViews > 0 ? avgShares / avgViews : 0;
  const base_interaction_friction    = Math.max(0, (1 - shareRatio * 100)) * 100;

  // ── Field-selection weighting ──────────────────────────────────────────────
  // When coverage is 0 (group not selected at all), dimension contributes a neutral 30
  // so unselected groups don't dominate. When coverage is 1 (all selected), full base score applies.
  // This ensures scores differ meaningfully based on what was selected.
  const NEUTRAL_BASELINE = 30;
  function weightedScore(base, cov) {
    if (cov === 0) return NEUTRAL_BASELINE;
    // Linearly blend from neutral towards full base score as coverage increases
    return NEUTRAL_BASELINE + (base - NEUTRAL_BASELINE) * cov;
  }

  const content_frequency       = weightedScore(base_content_frequency,       cvContent);
  const session_depth            = weightedScore(base_session_depth,            cvSession);
  const engagement_loop_intensity = weightedScore(base_engagement_loop,         cvEngage);
  const recommendation_speed     = weightedScore(base_recommendation_speed,    cvRec);
  const notification_pressure    = weightedScore(base_notification_pressure,   cvNotif);
  const interaction_friction     = weightedScore(base_interaction_friction,    cvInteract);

  return {
    content_frequency:          Math.round(Math.min(100, Math.max(0, content_frequency))          * 10) / 10,
    session_depth:               Math.round(Math.min(100, Math.max(0, session_depth))               * 10) / 10,
    engagement_loop_intensity:   Math.round(Math.min(100, Math.max(0, engagement_loop_intensity))   * 10) / 10,
    recommendation_speed:        Math.round(Math.min(100, Math.max(0, recommendation_speed))        * 10) / 10,
    notification_pressure:       Math.round(Math.min(100, Math.max(0, notification_pressure))       * 10) / 10,
    interaction_friction:        Math.round(Math.min(100, Math.max(0, interaction_friction))        * 10) / 10,
    // expose coverage so the report can show which dims were fully scored
    _coverage: { cvContent, cvSession, cvEngage, cvRec, cvNotif, cvInteract }
  };
}

// ─── Step 5: CAS Scoring Model ────────────────────────────────────────────
function computeCASScore(asmVars) {
  const normalize = (v) => Math.round((Math.min(v, 100) / 10) * 10) / 10;
  const cov = asmVars._coverage || {};

  // Map dimension → coverage value
  const dimensions = [
    { key: 'content_frequency_score',         raw: asmVars.content_frequency,         coverage: cov.cvContent  || 0 },
    { key: 'session_depth_score',              raw: asmVars.session_depth,              coverage: cov.cvSession  || 0 },
    { key: 'engagement_loop_intensity_score',  raw: asmVars.engagement_loop_intensity,  coverage: cov.cvEngage   || 0 },
    { key: 'recommendation_speed_score',       raw: asmVars.recommendation_speed,       coverage: cov.cvRec      || 0 },
    { key: 'notification_pressure_score',      raw: asmVars.notification_pressure,      coverage: cov.cvNotif    || 0 },
    { key: 'interaction_friction_score',       raw: asmVars.interaction_friction,       coverage: cov.cvInteract || 0 },
  ];

  const scores = {};
  dimensions.forEach(d => { scores[d.key] = normalize(d.raw); });

  // Weight each dimension by its field-selection coverage (0 = not selected, 1 = fully selected)
  // Dimensions with zero coverage still exist but at neutral; however the weighted avg
  // emphasises selected dimensions proportionally.
  const totalCoverage = dimensions.reduce((sum, d) => sum + Math.max(d.coverage, 0.001), 0);
  const finalScore = dimensions.reduce((sum, d) => {
    const weight = Math.max(d.coverage, 0.001) / totalCoverage;
    return sum + scores[d.key] * weight;
  }, 0);

  const final_cas_score = Math.round(finalScore * 10) / 10;

  let classification;
  if (final_cas_score <= 3.3) {
    classification = 'Low Attention Extraction';
  } else if (final_cas_score <= 6.6) {
    classification = 'Moderate Attention Extraction';
  } else {
    classification = 'High Attention Extraction';
  }

  return { ...scores, final_cas_score, classification };
}

// ─── ASM Analysis ────────────────────────────────────────────────────────
function runASMAnalysis(casScores) {
  // Map CAS scores (0-10) to ASM platform input format (0-100 for cf, 0-10 for others)
  const content_frequency = casScores.content_frequency_score * 10;
  const algorithmic_amplification = casScores.recommendation_speed_score;
  const emotional_salience = casScores.engagement_loop_intensity_score;
  const engagement_velocity = casScores.notification_pressure_score;
  const feedback_intensity = (10 - casScores.interaction_friction_score); // inverse — lower friction = higher feedback

  // Attention Pressure Index (nonlinear CAS formula)
  const cf = content_frequency / 100;
  const aa = algorithmic_amplification / 10;
  const es = emotional_salience / 10;
  const ev = engagement_velocity / 10;
  const fi = feedback_intensity / 10;
  const basePressure = cf * Math.pow(Math.max(aa, 0.01), 1.4) * (1 + es);
  const feedbackLoop = ev * fi * (1 + cf);
  const api = Math.min(100, Math.round((basePressure * 0.6 + feedbackLoop * 0.4) * 100 * 10) / 10);

  // ASM Behaviors
  const behaviors = [];
  if (api > 20) behaviors.push("selective_exposure");
  if (api > 40) behaviors.push("muting");
  if (api > 55) behaviors.push("avoidance");
  if (api > 70) behaviors.push("disengagement");
  if (api > 85) behaviors.push("withdrawal");

  // ASM Score
  const safeguardFreq = Math.min(10, (api / 100) * 10);
  const loadVolatility = Math.min(10, Math.abs(api - 50) / 10);
  const recovery = Math.max(0, 10 - (api / 100) * 8);
  const behaviorDepth = behaviors.length;

  const safeguardEffectiveness = api > 0 ? (safeguardFreq / 10) * (api / 100) * 20 : 0;
  const stabilityBonus = (1 - loadVolatility / 10) * 25;
  const recoveryContribution = (recovery / 10) * 30;
  const adaptationScore = (behaviorDepth / 5) * 15;
  const collapsePenalty = api > 80 && recovery < 3 ? -15 : 0;
  const asm_score = Math.max(0, Math.min(100, Math.round((safeguardEffectiveness + stabilityBonus + recoveryContribution + adaptationScore + collapsePenalty) * 10) / 10));

  // ASM Determination
  let asm_determination;
  if (asm_score >= 75) asm_determination = "Meets ASM Standards";
  else if (asm_score >= 35) asm_determination = "Partially Meets ASM Standards";
  else asm_determination = "Does Not Meet ASM Standards";

  return { api, asm_score, asm_determination, behaviors, safeguard_activation_frequency: Math.round(safeguardFreq * 10) / 10, attention_load_volatility: Math.round(loadVolatility * 10) / 10, recovery_score: Math.round(recovery * 10) / 10 };
}

// ─── SIA Flag Scoring ─────────────────────────────────────────────────────
function runSIAScoring(api, asmScore, behaviors) {
  function norm(val, max) { return Math.min(100, Math.max(0, (val / max) * 100)); }
  function clamp(val, min = 0, max = 100) { return Math.min(max, Math.max(min, val)); }

  const apiContrib = norm(api, 100) * 0.35;
  const asmInverse = clamp(100 - asmScore, 0, 100) * 0.15;
  const disengaged = behaviors.includes("disengagement") || behaviors.includes("withdrawal");
  const behaviorContrib = disengaged ? 20 : behaviors.includes("avoidance") ? 10 : 0;
  const algoBoost = 15; // TikTok is always highAlgo
  const baseFloor = 12;

  // Score key AIO flags relevant to TikTok (social platform with children + adolescents)
  const aio_scores = {
    "AIO-A1": Math.round(clamp(baseFloor + (apiContrib + asmInverse + behaviorContrib + algoBoost) * 1.0)),
    "AIO-A2": Math.round(clamp(baseFloor + (apiContrib + asmInverse + behaviorContrib) * 0.9)),
    "AIO-Y1": Math.round(clamp(baseFloor + (apiContrib + asmInverse + algoBoost + (behaviors.includes("muting") ? 10 : 0)) * 1.0))
  };

  // DDIO flags
  const ddio_base = baseFloor + (norm(api, 100) * 0.25 + clamp(100 - asmScore, 0, 100) * 0.1) * 1.0;
  const ddio_scores = {
    "DD-1A": Math.round(clamp(ddio_base * 0.6)),
    "DD-1B": Math.round(clamp(ddio_base * 1.0)),
    "DD-2A": Math.round(clamp(ddio_base * 0.7))
  };

  // RSIO flags
  const rsio_base = baseFloor + (norm(api, 100) * 0.2 + clamp(100 - asmScore, 0, 100) * 0.1 + (api > 60 ? 15 : api > 40 ? 8 : 0)) * 0.65;
  const rsio_scores = {
    "RSIO-R2": Math.round(clamp(rsio_base * 1.0)),
    "RSIO-R4": Math.round(clamp(rsio_base * 1.0))
  };

  const all_scores = { ...aio_scores, ...ddio_scores, ...rsio_scores };
  const confirmed_count = Object.values(all_scores).filter(s => s >= 40).length;
  const avg_sia_score = Math.round(Object.values(all_scores).reduce((a, b) => a + b, 0) / Object.values(all_scores).length);

  return { flag_scores: all_scores, confirmed_count, avg_sia_score };
}

// ─── Step 6: Store Processed + Report ─────────────────────────────────────
async function storeProcessedData(base44, platform, rawDataId, asmVars) {
  const record = await base44.asServiceRole.entities.ASMProcessedData.create({
    raw_data_id: rawDataId,
    platform,
    timestamp: new Date().toISOString(),
    content_frequency: asmVars.content_frequency,
    session_depth: asmVars.session_depth,
    engagement_loop_intensity: asmVars.engagement_loop_intensity,
    recommendation_speed: asmVars.recommendation_speed,
    notification_pressure: asmVars.notification_pressure,
    interaction_friction: asmVars.interaction_friction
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

// ─── Master Pipeline ───────────────────────────────────────────────────────
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'assessor', 'authority'].includes(user.role)) {
      return Response.json({ error: 'Forbidden: Insufficient role' }, { status: 403 });
    }

    const body = await req.json();
    const selectedFields = body.selectedFields || [];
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
      const narrativePrompt = `You are a CAS (Cognitive Attentional Standard) analyst. Write a detailed, professional 3-4 paragraph narrative explaining the following TikTok assessment results. Include what the scores mean, key risk areas, and a summary conclusion.

Platform: TikTok
Final CAS Score: ${casScores.final_cas_score}/10 (${casScores.classification})

ASM Variable Scores (0-10 scale):
- Content Frequency: ${casScores.content_frequency_score}
- Session Depth: ${casScores.session_depth_score}
- Engagement Loop Intensity: ${casScores.engagement_loop_intensity_score}
- Recommendation Speed: ${casScores.recommendation_speed_score}
- Notification Pressure: ${casScores.notification_pressure_score}
- Interaction Friction: ${casScores.interaction_friction_score}

ASM Analysis:
- Attention Pressure Index: ${asmAnalysis.api}/100
- ASM Score: ${asmAnalysis.asm_score}/100
- ASM Determination: ${asmAnalysis.asm_determination}
- Recovery Score: ${asmAnalysis.recovery_score}/10
- Active Behaviors: ${asmAnalysis.behaviors.join(', ') || 'None'}

SIA Flag Results:
- Confirmed Flags: ${siaResults.confirmed_count}
- Average SIA Score: ${siaResults.avg_sia_score}/100
- Flag Breakdown: ${Object.entries(siaResults.flag_scores).map(([k,v]) => `${k}=${v}`).join(', ')}

Write the narrative in plain prose (no bullet points, no headers). Be specific about the numbers and their implications for user attention and platform safety.`;

      const narrativeRes = await base44.asServiceRole.integrations.Core.InvokeLLM({ prompt: narrativePrompt });
      narrative = narrativeRes;
    } catch (e) {
      console.error('Narrative generation failed:', e.message);
      narrative = null;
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
      timestamp: report.timestamp
    });

  } catch (error) {
    console.error('runCAS_API_Assessment error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});