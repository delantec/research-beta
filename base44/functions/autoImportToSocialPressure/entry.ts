import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const PLATFORM_KEYWORDS = {
  "X": ["x.com", "twitter.com", "twitter", "x (twitter)", '"x"', "x social"],
  "Instagram": ["instagram.com", "instagram"],
  "TikTok": ["tiktok.com", "tiktok"],
  "Reddit": ["reddit.com", "reddit"],
  "YouTube": ["youtube.com", "youtube"],
  "Facebook": ["facebook.com", "facebook"],
  "Threads": ["threads.net", "threads"],
  "Bluesky": ["bsky.app", "bluesky"],
  "Twitch": ["twitch.tv", "twitch"],
};

function detectPlatform(assessment) {
  const haystack = [
    assessment.organization_name || "",
    assessment.system_product_name || "",
    assessment.primary_url || "",
  ].join(" ").toLowerCase();

  for (const [platform, keywords] of Object.entries(PLATFORM_KEYWORDS)) {
    if (keywords.some((kw) => haystack.includes(kw))) {
      return platform;
    }
  }
  return null;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    let assessmentId = null;

    // Support both direct call { assessmentId } and automation payload { event, data }
    const body = await req.json().catch(() => ({}));

    if (body.assessmentId) {
      assessmentId = body.assessmentId;
    } else if (body.data?.assessment_id) {
      assessmentId = body.data.assessment_id;
    } else if (body.event?.entity_id) {
      // entity automation on Score — look up score to get assessment_id
      const score = await base44.asServiceRole.entities.Score.get(body.event.entity_id);
      assessmentId = score?.assessment_id;
    }

    if (!assessmentId) {
      return Response.json({ skipped: true, reason: "No assessment_id resolved" });
    }

    // Fetch assessment
    const assessment = await base44.asServiceRole.entities.Assessment.get(assessmentId);
    if (!assessment) {
      return Response.json({ error: `Assessment ${assessmentId} not found` }, { status: 404 });
    }

    // Detect platform
    const platform = detectPlatform(assessment);
    if (!platform) {
      return Response.json({ skipped: true, reason: "Not a recognized social media platform", org: assessment.organization_name });
    }

    // Check all 3 scores exist
    const scores = await base44.asServiceRole.entities.Score.filter({ assessment_id: assessmentId });
    const formTypes = scores.map((s) => s.form_type);
    const hasAll = ["AEA", "AIS", "SPI"].every((t) => formTypes.includes(t));
    if (!hasAll) {
      return Response.json({ skipped: true, reason: "Not all scores complete", found: formTypes });
    }

    const aeaScore = scores.find((s) => s.form_type === "AEA");
    const aisScore = scores.find((s) => s.form_type === "AIS");
    const spiScore = scores.find((s) => s.form_type === "SPI");

    // Parse crawler data for metrics
    let crawlerMetrics = {};
    try {
      let crawlerRaw = assessment.crawler_data;
      if (crawlerRaw && crawlerRaw.startsWith("http")) {
        const res = await fetch(crawlerRaw);
        crawlerRaw = await res.text();
      }
      const crawlerData = JSON.parse(crawlerRaw || "{}");
      const pages = crawlerData.pages_crawled || crawlerData.total_pages || 200;
      crawlerMetrics = {
        pages_crawled: pages,
        avg_load_time_ms: crawlerData.avg_load_time_ms || 0,
        has_autoplay: crawlerData.has_autoplay || false,
        has_push_notifications: crawlerData.has_push_notifications || false,
        has_infinite_scroll: crawlerData.has_infinite_scroll || false,
      };
    } catch (_) {
      crawlerMetrics = { pages_crawled: 200 };
    }

    // Parse detected signals
    let signalCounts = { aea: 0, ais: 0, spi: 0, total: 0 };
    try {
      const sig = JSON.parse(assessment.detected_signals || "{}");
      signalCounts = {
        aea: (sig.aea || []).length,
        ais: (sig.ais || []).length,
        spi: (sig.spi || []).length,
        total: sig.total || 0,
      };
    } catch (_) {}

    // Parse algorithm detection for ASM scores
    let asmData = {};
    try {
      const alg = JSON.parse(assessment.algorithm_detection_report || "{}");
      asmData = alg.asm_scoring || {};
    } catch (_) {}

    // Map CAS scores to CAS input parameters (normalize to 0-10 scale)
    const aeaTotal = aeaScore?.total || 0; // max ~64 (16 q * 4)
    const aisTotal = aisScore?.total || 0; // max ~60 (12 q * 5)
    const spiTotal = spiScore?.total || 0; // max ~56 (14 q * 4)

    const contentFrequency = Math.min(100, Math.round((aeaTotal / 64) * 100));
    const algorithmicAmplification = parseFloat(((aeaTotal / 64) * 10).toFixed(2));
    const emotionalSalience = parseFloat(((aisTotal / 60) * 10).toFixed(2));
    const engagementVelocity = parseFloat(((asmData.safeguard_activation_frequency || 5) / 10 * 10).toFixed(2));
    const feedbackIntensity = parseFloat(((spiTotal / 56) * 10).toFixed(2));
    const api = Math.round(
      contentFrequency * 0.25 +
      algorithmicAmplification * 10 * 0.2 +
      emotionalSalience * 10 * 0.2 +
      engagementVelocity * 10 * 0.2 +
      feedbackIntensity * 10 * 0.15
    );

    const storedMetrics = JSON.stringify({
      ...crawlerMetrics,
      signal_counts: signalCounts,
      aea_score: aeaTotal,
      ais_score: aisTotal,
      spi_score: spiTotal,
      asm_score: asmData.asm_score || null,
      asm_behaviors: asmData.triggered_behaviors || [],
    });

    // Check if a record already exists for this assessment
    const existing = await base44.asServiceRole.entities.SocialPressureInput.filter({ assessment_id: assessmentId });
    const existingImport = existing.find((r) => r.snapshot_label === "assessment-import");

    const recordData = {
      platform,
      content_frequency: contentFrequency,
      algorithmic_amplification: algorithmicAmplification,
      emotional_salience: emotionalSalience,
      engagement_velocity: engagementVelocity,
      feedback_intensity: feedbackIntensity,
      attention_pressure_index: api,
      assessment_id: assessmentId,
      website_url: assessment.primary_url || "",
      website_label: assessment.organization_name || assessment.system_product_name || platform,
      crawler_metrics: storedMetrics,
      snapshot_label: "assessment-import",
    };

    let result;
    if (existingImport) {
      result = await base44.asServiceRole.entities.SocialPressureInput.update(existingImport.id, recordData);
    } else {
      result = await base44.asServiceRole.entities.SocialPressureInput.create(recordData);
    }

    return Response.json({ success: true, platform, record: result });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});