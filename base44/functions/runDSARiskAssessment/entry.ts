import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// ─── TikTok API Integration ───────────────────────────────────────────────────
async function fetchTikTokDSAData() {
  const clientKey = Deno.env.get('TIKTOK_CLIENT_KEY');
  const clientSecret = Deno.env.get('TIKTOK_CLIENT_SECRET');
  if (!clientKey || !clientSecret) throw new Error('TikTok API credentials not configured.');

  const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_key: clientKey, client_secret: clientSecret, grant_type: 'client_credentials' })
  });
  if (!tokenRes.ok) throw new Error(`TikTok token failed (${tokenRes.status}): ${await tokenRes.text()}`);
  const tokenData = await tokenRes.json();
  const accessToken = tokenData.access_token;
  if (!accessToken) throw new Error(`No access_token in TikTok response: ${JSON.stringify(tokenData)}`);

  const queryBody = {
    query: { and: [{ operation: "GT", field_name: "view_count", field_values: ["1000"] }] },
    start_date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0].replace(/-/g, ''),
    end_date: new Date().toISOString().split('T')[0].replace(/-/g, ''),
    max_count: 50
  };
  const url = new URL('https://open.tiktokapis.com/v2/research/video/query/');
  url.searchParams.append('fields', 'id,video_description,create_time,like_count,comment_count,share_count,view_count');

  const dataRes = await fetch(url.toString(), {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(queryBody)
  });
  if (!dataRes.ok) throw new Error(`TikTok data fetch failed (${dataRes.status}): ${await dataRes.text()}`);
  return await dataRes.json();
}

// Derive DSA variables from live TikTok API data
function deriveVariablesFromTikTokAPI(rawData) {
  const videos = rawData?.data?.videos || [];
  const n = Math.max(videos.length, 1);

  const avgViews    = videos.reduce((s, v) => s + (v.view_count    || 0), 0) / n;
  const avgLikes    = videos.reduce((s, v) => s + (v.like_count    || 0), 0) / n;
  const avgComments = videos.reduce((s, v) => s + (v.comment_count || 0), 0) / n;
  const avgShares   = videos.reduce((s, v) => s + (v.share_count   || 0), 0) / n;
  const totalEngagement = avgLikes + avgComments + avgShares;
  const shareRatio = avgViews > 0 ? avgShares / avgViews : 0;
  const now = Date.now() / 1000;
  const avgAge = videos.reduce((s, v) => s + Math.max(0, now - (v.create_time || now)), 0) / n;

  console.log(`[DSA API] Videos: ${videos.length}, avgViews: ${avgViews.toFixed(0)}, avgLikes: ${avgLikes.toFixed(0)}, avgShares: ${avgShares.toFixed(0)}`);

  // TikTok structural floors — platform design guarantees minimum risk levels
  const BASE = {
    virality_rate: 72, amplification_bias: 80, exposure_skew: 68,
    algorithmic_weight: 88, engagement_loop_strength: 82, recommendation_dependency: 79,
    default_bias: 75, control_access: 60, opt_out_barriers: 65,
    content_clustering: 70, echo_chamber_score: 66, exposure_divergence: 62,
    scroll_trigger: 85, autoplay: 90, infinite_feed: 88, session_duration: 74
  };

  // Data-derived deltas from live API response
  const engagementBoost = Math.min(20, totalEngagement / 800);                          // +0–20 from real engagement volume
  const viralitySignal  = Math.min(20, (shareRatio / 0.05) * 20);                       // +0–20 from share ratio
  const freshnessSignal = Math.max(0, 1 - avgAge / (7 * 24 * 3600)) * 15;              // +0–15 from content freshness
  const commentDepth    = avgViews > 0 ? Math.min(10, (avgComments / avgViews) / 0.02 * 10) : 0; // engagement depth

  return {
    platform: 'TikTok',
    virality_rate:             clamp(BASE.virality_rate + viralitySignal),
    amplification_bias:        clamp(BASE.amplification_bias + freshnessSignal * 0.5),
    exposure_skew:             clamp(BASE.exposure_skew + engagementBoost * 0.4),
    algorithmic_weight:        clamp(BASE.algorithmic_weight + freshnessSignal * 0.3),
    engagement_loop_strength:  clamp(BASE.engagement_loop_strength + engagementBoost),
    recommendation_dependency: clamp(BASE.recommendation_dependency + freshnessSignal * 0.4),
    default_bias:              clamp(BASE.default_bias),
    control_access:            clamp(BASE.control_access),
    opt_out_barriers:          clamp(BASE.opt_out_barriers),
    content_clustering:        clamp(BASE.content_clustering + commentDepth * 0.5),
    echo_chamber_score:        clamp(BASE.echo_chamber_score + engagementBoost * 0.3),
    exposure_divergence:       clamp(BASE.exposure_divergence),
    scroll_trigger:            clamp(BASE.scroll_trigger),
    autoplay:                  clamp(BASE.autoplay),
    infinite_feed:             clamp(BASE.infinite_feed),
    session_duration:          clamp(BASE.session_duration + engagementBoost * 0.5),
    _api_metadata: { videos_sampled: videos.length, avgViews, avgLikes, avgComments, avgShares, shareRatio, avgAge }
  };
}

// ─── Web Crawl Risk Derivation ───────────────────────────────────────────────
async function deriveVariablesFromCrawl(url, overrides = {}) {
  let html = '';
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CAS-DSA-Bot/1.0)' },
      signal: AbortSignal.timeout(15000)
    });
    html = await res.text();
  } catch (e) {
    console.warn(`[DSA Crawl] Fetch failed for ${url}: ${e.message}`);
  }

  const lower = html.toLowerCase();
  const len = html.length || 1;

  // Structural signals derived from HTML content
  const hasAutoplay       = (lower.match(/autoplay/g)        || []).length;
  const hasInfinitScroll  = (lower.match(/infinite[-_]scroll|load.?more|pagination/g) || []).length;
  const hasNotifications  = (lower.match(/notification|push.?alert|subscribe/g) || []).length;
  const hasVideoCount     = (lower.match(/<video|video\.js|videojs/g) || []).length;
  const hasAds            = (lower.match(/advertisement|google.*ad|dfp|gpt\.js|adsbygoogle/g) || []).length;
  const hasSocialEmbed    = (lower.match(/facebook|twitter|instagram|tiktok|youtube/g) || []).length;
  const hasComments       = (lower.match(/comment|disqus|livefyre/g) || []).length;
  const hasPersonalization= (lower.match(/personali[sz]|recommend|for.?you|because.?you/g) || []).length;
  const hasOptOut         = (lower.match(/opt.?out|unsubscribe|privacy.?settings|cookie.?settings/g) || []).length;
  const hasClickbait      = (lower.match(/you.?won.?t.?believe|shocking|viral|trending|must.?see/g) || []).length;
  const scriptCount       = (lower.match(/<script/g) || []).length;
  const linkDensity       = Math.min(100, ((lower.match(/<a /g) || []).length / (len / 5000)) * 10);

  // Normalize signals to 0-100 variables
  const autoplayScore      = Math.min(100, hasAutoplay * 25 + 40);
  const scrollScore        = Math.min(100, hasInfinitScroll * 30 + 35);
  const notifScore         = Math.min(100, hasNotifications * 15 + 30);
  const viralityScore      = Math.min(100, hasClickbait * 15 + hasSocialEmbed * 5 + 30);
  const adScore            = Math.min(100, hasAds * 10 + 20);
  const algoScore          = Math.min(100, hasPersonalization * 20 + scriptCount * 1.5 + 30);
  const controlScore       = Math.max(0, 70 - hasOptOut * 15);  // more opt-outs = lower (better) barrier
  const engagementLoopScore= Math.min(100, hasComments * 8 + hasVideoCount * 10 + 35);
  const sessionScore       = Math.min(100, scrollScore * 0.5 + autoplayScore * 0.3 + notifScore * 0.2);

  console.log(`[DSA Crawl] URL: ${url}, autoplay:${hasAutoplay}, infiniteScroll:${hasInfinitScroll}, personalization:${hasPersonalization}, clickbait:${hasClickbait}, scripts:${scriptCount}`);

  const vars = {
    platform: 'Website',
    virality_rate:             clamp(viralityScore),
    amplification_bias:        clamp(algoScore),
    exposure_skew:             clamp(adScore + linkDensity * 0.3),
    algorithmic_weight:        clamp(algoScore + hasPersonalization * 5),
    engagement_loop_strength:  clamp(engagementLoopScore),
    recommendation_dependency: clamp(algoScore * 0.8),
    default_bias:              clamp(controlScore),
    control_access:            clamp(controlScore * 0.8),
    opt_out_barriers:          clamp(controlScore),
    content_clustering:        clamp(viralityScore * 0.7 + algoScore * 0.3),
    echo_chamber_score:        clamp(algoScore * 0.6 + viralityScore * 0.4),
    exposure_divergence:       clamp(50 + (hasPersonalization - hasOptOut) * 5),
    scroll_trigger:            clamp(scrollScore),
    autoplay:                  clamp(autoplayScore),
    infinite_feed:             clamp(scrollScore * 0.9 + notifScore * 0.1),
    session_duration:          clamp(sessionScore),
    ...overrides
  };

  return vars;
}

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
    const { platform = 'TikTok', raw_data = {}, variable_overrides = {}, snapshot_label = '', input_mode = 'manual', crawl_url = '' } = body;

    let vars;
    let apiMetadata = null;

    if (input_mode === 'api' && platform === 'TikTok') {
      // API mode: Fetch live TikTok data and derive variables from real signals
      const tikTokRaw = await fetchTikTokDSAData();
      vars = deriveVariablesFromTikTokAPI(tikTokRaw);
      apiMetadata = vars._api_metadata;
      delete vars._api_metadata;
      console.log(`[DSA API mode] Derived vars from ${apiMetadata.videos_sampled} TikTok videos`);
    } else if (input_mode === 'crawl' && crawl_url) {
      // Crawl mode: fetch the website and derive risk variables from its structure/content
      vars = await deriveVariablesFromCrawl(crawl_url, variable_overrides);
    } else {
      // Manual mode: Use normalized data + manual overrides
      const normalizedData = normalizePlatformData(platform || 'Meta', raw_data);
      vars = deriveVariables(platform || 'Meta', normalizedData, variable_overrides);
    }

    // Ensure platform is set on vars
    if (!vars.platform) vars.platform = platform || 'Meta';

    // Step 3: Run scoring engine
    const irs   = calcIRS(vars);
    const mrs   = calcMRS(vars);
    const uars  = calcUARS(vars);
    const sirs  = calcSIRS(vars);
    const as_s  = calcAS(vars);
    const total = calcTotal(irs, mrs, uars, sirs, as_s);
    const classification = classifyRisk(total);
    const flags = generateFlags(irs, mrs, uars, sirs, total);

    const effectivePlatform = vars.platform || platform || 'Meta';

    const output = {
      platform: effectivePlatform,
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
      platform: effectivePlatform,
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
      normalized_data: JSON.stringify(apiMetadata || {}),
      crawl_url: input_mode === 'crawl' ? crawl_url : undefined,
      audit_ready: true,
      snapshot_label: snapshot_label || (input_mode === 'crawl' ? `Web Crawl — ${crawl_url}` : `${effectivePlatform} — ${new Date().toLocaleString()}`)
    });

    return Response.json({ success: true, snapshot_id: snapshot.id, output, variables: vars, api_metadata: apiMetadata, input_mode });

  } catch (error) {
    console.error('runDSARiskAssessment error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});