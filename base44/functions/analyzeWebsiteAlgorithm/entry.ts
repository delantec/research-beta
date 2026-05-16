/**
 * analyzeWebsiteAlgorithm
 * Crawls a website URL from a given Assessment and uses AI + SIA scoring model
 * to detect algorithmic manipulation, dark patterns, attention burden, and
 * sociological impact (AIO / DDIO / RSIO flags).
 * Results are automatically saved to the Assessment record.
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const MAX_PAGES = 15;
const MAX_CRAWL_MS = 45000;
const CONFIRM_THRESHOLD = 40;

// ── SIA Registry (inlined from lib/siaRegistry for Deno) ────────────────────

const AIO_TRIGGERS = [
  { id: "AIO-A1", label: "Developmental Pressure & Social Urgency", cohorts: ["adolescents"],
    trigger: "Urgency language + social visibility (streaks, 'missed,' rankings)",
    design_assumption: "Emotional regulation under pressure",
    hpa: { design_feature: "Urgency + social signals", structural_vulnerability: "Developmental sensitivity to social pressure", likely_harm_outcome: "Anxiety, compulsive engagement, punitive exposure" } },
  { id: "AIO-A2", label: "Executive Function & Time-Autonomy Assumption", cohorts: ["children", "adolescents"],
    trigger: "Strict deadlines, no recovery, no adult mediation",
    design_assumption: "Full control over time",
    hpa: { design_feature: "Time-critical requirements", structural_vulnerability: "Limited autonomy and scheduling control", likely_harm_outcome: "Unavoidable non-compliance, sanction exposure" } },
  { id: "AIO-O1", label: "Memory Load & Interface Density", cohorts: ["older_adults"],
    trigger: "Dense UI, multi-step workflows, recall-dependent tasks",
    design_assumption: "Stable working memory",
    hpa: { design_feature: "High cognitive and memory load", structural_vulnerability: "Age-related memory change", likely_harm_outcome: "Errors, exclusion, administrative failure" } },
  { id: "AIO-O2", label: "Speed Norm & Reaction Time Bias", cohorts: ["older_adults"],
    trigger: "Timeouts, fast confirmations",
    design_assumption: "Uniform reaction speed",
    hpa: { design_feature: "Speed-normed interaction", structural_vulnerability: "Reduced reaction speed", likely_harm_outcome: "Task failure, loss of access" } },
  { id: "AIO-Y1", label: "Always-On Availability Norm", cohorts: ["young_adults"],
    trigger: "After-hours alerts, continuous availability",
    design_assumption: "Continuous attention supply",
    hpa: { design_feature: "Persistent engagement expectation", structural_vulnerability: "Precarious labor & social dependency", likely_harm_outcome: "Burnout, stress normalization" } },
];

const DDIO_FLAGS = [
  { id: "DD-1A", label: "Digital-Only Access Requirement", category: "DD-1 (Access)",
    trigger: "Internet required, no offline option",
    hpa: { design_feature: "Mandatory digital-only workflows", structural_vulnerability: "Lack of broadband, devices, or stable connectivity", likely_harm_outcome: "Inability to access essential services; forced exclusion" } },
  { id: "DD-1B", label: "High-Bandwidth Dependency", category: "DD-1 (Access)",
    trigger: "Video / real-time systems without low-bandwidth mode",
    hpa: { design_feature: "High-speed internet assumptions", structural_vulnerability: "Rural, low-income, or unstable connectivity environments", likely_harm_outcome: "Persistent access failure; degraded participation" } },
  { id: "DD-1C", label: "Device Exclusivity", category: "DD-1 (Access)",
    trigger: "Requires specific device type",
    hpa: { design_feature: "Device-specific functionality", structural_vulnerability: "Device scarcity or shared device environments", likely_harm_outcome: "Reduced or blocked system access" } },
  { id: "DD-2A", label: "Digital Literacy Assumption", category: "DD-2 (Skills)",
    trigger: "Complex flows without guidance",
    hpa: { design_feature: "Complex workflows and abstract interface logic", structural_vulnerability: "Low digital literacy or non-expert users", likely_harm_outcome: "Errors, task failure, process abandonment" } },
  { id: "DD-2B", label: "Language & Comprehension Load", category: "DD-2 (Skills)",
    trigger: "Dense technical or bureaucratic language",
    hpa: { design_feature: "High reading and comprehension demands", structural_vulnerability: "ESL users, low literacy, cognitive fatigue", likely_harm_outcome: "Misinterpretation, incorrect compliance" } },
  { id: "DD-2C", label: "Navigation & Memory Burden", category: "DD-2 (Skills)",
    trigger: "Multi-step non-persistent workflows",
    hpa: { design_feature: "Multi-step, non-persistent workflows", structural_vulnerability: "Limited working memory or attention capacity", likely_harm_outcome: "Incomplete processes, administrative errors" } },
  { id: "DD-3A", label: "Penalty-Weighted Design", category: "DD-3 (Outcomes)",
    trigger: "Automatic penalties, no recovery",
    hpa: { design_feature: "Hard deadlines and sanction escalation", structural_vulnerability: "Low time autonomy or high dependency", likely_harm_outcome: "Disproportionate loss of benefits or access" } },
  { id: "DD-3B", label: "Unequal Outcome Realization", category: "DD-3 (Outcomes)",
    trigger: "Benefits require surplus resources",
    hpa: { design_feature: "Resource-dependent success pathways", structural_vulnerability: "Low socioeconomic or time resources", likely_harm_outcome: "Unequal benefit distribution despite equal participation" } },
  { id: "DD-3C", label: "Compounding Failure Risk", category: "DD-3 (Outcomes)",
    trigger: "Failure cascades across systems",
    hpa: { design_feature: "Linked system escalation", structural_vulnerability: "High institutional dependency", likely_harm_outcome: "Cumulative exclusion and long-term disadvantage" } },
];

const RSIO_FLAGS = [
  { id: "RSIO-R1", label: "Bureaucratic Density Risk", trigger: "Multi-agency layered compliance",
    hpa: { design_feature: "Bureaucratic layering", structural_vulnerability: "Concentrated institutional exposure", likely_harm_outcome: "Cognitive exhaustion, exclusion" } },
  { id: "RSIO-R2", label: "Surveillance-Weighted Design", trigger: "Monitoring emphasized over assistance",
    hpa: { design_feature: "Surveillance-first logic", structural_vulnerability: "Racialized monitoring environments", likely_harm_outcome: "Elevated sanction risk, mistrust" } },
  { id: "RSIO-R3", label: "Digital Exclusion Clustering", trigger: "Digital-only compliance in clustered areas",
    hpa: { design_feature: "Digital monoculture", structural_vulnerability: "Concentrated access gaps", likely_harm_outcome: "Systematic exclusion" } },
  { id: "RSIO-R4", label: "Penalty Concentration Risk", trigger: "Automated penalties with escalation",
    hpa: { design_feature: "Penalty-weighted automation", structural_vulnerability: "High institutional dependency", likely_harm_outcome: "Compounding disadvantage" } },
];

// ── SIA Scoring ────────────────────────────────────────────────────────────────

function norm(val, max) { return Math.min(100, Math.max(0, (val / max) * 100)); }
function clamp(val, min = 0, max = 100) { return Math.min(max, Math.max(min, val)); }

function getSIASeverity(score) {
  if (score >= 75) return "critical";
  if (score >= 55) return "high";
  if (score >= 35) return "moderate";
  return "low";
}

function scoreSIAFlags({ platform, api = 0, crawlerMetrics = {} }) {
  const aeaSignals = crawlerMetrics.aea_signals ?? 0;
  const aisSignals = crawlerMetrics.ais_signals ?? 0;
  const spiSignals = crawlerMetrics.spi_signals ?? 0;
  const totalSignals = crawlerMetrics.total_signals ?? 0;
  const totalPages = crawlerMetrics.pages_crawled ?? 0;

  const apiContrib = norm(api, 100) * 0.3;
  const baseFloor = 12;

  const scores = {};
  const confirmed = {};
  const severity = {};

  AIO_TRIGGERS.forEach((flag) => {
    let score = baseFloor + apiContrib;
    if (flag.id === "AIO-A1") score += clamp(norm(aisSignals, 20) * 0.2, 0, 20);
    if (flag.id === "AIO-A2") score += clamp(norm(spiSignals, 15) * 0.15, 0, 15);
    if (flag.id === "AIO-O1") score += clamp(norm(aeaSignals, 20) * 0.2, 0, 20) + (totalSignals > 30 ? 15 : totalSignals > 15 ? 8 : 0);
    if (flag.id === "AIO-O2") score += clamp(norm(aeaSignals, 20) * 0.15, 0, 15);
    if (flag.id === "AIO-Y1") score += clamp(norm(aisSignals, 20) * 0.1, 0, 10);
    score = Math.round(clamp(score, 0, 100));
    scores[flag.id] = score;
    confirmed[flag.id] = score >= CONFIRM_THRESHOLD;
    severity[flag.id] = getSIASeverity(score);
  });

  DDIO_FLAGS.forEach((flag) => {
    let score = baseFloor + norm(api, 100) * 0.25;
    if (flag.id === "DD-1A") score += clamp(norm(aeaSignals, 25) * 0.25, 0, 25) + (totalPages > 20 ? 15 : totalPages > 5 ? 8 : 0);
    if (flag.id === "DD-1B") score += clamp(norm(aeaSignals, 20) * 0.2, 0, 20);
    if (flag.id === "DD-1C") score += clamp(norm(aeaSignals, 20) * 0.15, 0, 15);
    if (flag.id === "DD-2A") score += clamp(norm(aeaSignals, 25) * 0.25, 0, 25) + (totalPages > 15 ? 12 : 0);
    if (flag.id === "DD-2B") score += clamp(norm(aeaSignals, 20) * 0.2, 0, 20);
    if (flag.id === "DD-2C") score += clamp(norm(spiSignals, 15) * 0.2, 0, 20) + clamp(norm(aeaSignals, 20) * 0.15, 0, 15);
    if (flag.id === "DD-3A") score += clamp(norm(spiSignals, 15) * 0.25, 0, 25);
    if (flag.id === "DD-3B") score += clamp(norm(spiSignals, 15) * 0.2, 0, 20);
    if (flag.id === "DD-3C") score += clamp(norm(spiSignals, 15) * 0.2, 0, 20) + (totalPages > 30 ? 15 : totalPages > 10 ? 8 : 0);
    score = Math.round(clamp(score, 0, 100));
    scores[flag.id] = score;
    confirmed[flag.id] = score >= CONFIRM_THRESHOLD;
    severity[flag.id] = getSIASeverity(score);
  });

  RSIO_FLAGS.forEach((flag) => {
    const spiContrib = clamp(norm(spiSignals, 20) * 0.35, 0, 35);
    const pressureBoost = api > 60 ? 15 : api > 40 ? 8 : 0;
    let score = baseFloor + norm(api, 100) * 0.2 + spiContrib;
    if (flag.id === "RSIO-R1") score += (totalPages > 20 ? 15 : totalPages > 10 ? 8 : 0);
    if (flag.id === "RSIO-R2") score += clamp(norm(aeaSignals, 20) * 0.15, 0, 15) + pressureBoost;
    if (flag.id === "RSIO-R3") score += clamp(norm(aeaSignals, 15) * 0.15, 0, 15);
    if (flag.id === "RSIO-R4") score += pressureBoost;
    score = Math.round(clamp(score, 0, 100));
    scores[flag.id] = score;
    confirmed[flag.id] = score >= CONFIRM_THRESHOLD;
    severity[flag.id] = getSIASeverity(score);
  });

  return { scores, confirmed, severity };
}

// ── Crawl helpers ─────────────────────────────────────────────────────────────

async function safeFetch(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/122.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Cache-Control': 'no-cache',
      },
      redirect: 'follow',
    });
    clearTimeout(timer);
    return res;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function extractLinks(html, base, allowedHostnames) {
  const links = [];
  const hrefRegex = /href=["']([^"'#?]+)/gi;
  let m;
  while ((m = hrefRegex.exec(html)) !== null) {
    try {
      const abs = new URL(m[1], base);
      if (allowedHostnames.has(abs.hostname)) links.push(abs.href.split('?')[0].split('#')[0]);
    } catch { /* skip */ }
  }
  return [...new Set(links)];
}

function extractText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 3000);
}

function extractMetaSignals(html, url) {
  return {
    has_infinite_scroll: /infinite.?scroll|loadMore|load.?more/i.test(html),
    has_autoplay: /autoplay/i.test(html),
    has_push_notifications: /push.?notif|requestPermission/i.test(html),
    has_countdown_timer: /countdown|timer|time.?left|expires.?in/i.test(html),
    has_social_proof: /people.?viewing|others.?looking|trending|popular.?now/i.test(html),
    has_urgency_language: /limited.?time|act.?now|don't.?miss|hurry|today.?only/i.test(html),
    has_hidden_costs: /fees.?may.?apply|plus.?fees|additional.?charges/i.test(html),
    has_forced_continuity: /subscription|auto.?renew|recurring/i.test(html),
    has_misdirection: /confirm.?shaming|no.?thanks|i.?don't.?want/i.test(html),
    has_attention_capture: /notification.?badge|unread|you.?have.?\d/i.test(html),
    has_variable_reward: /surprise|mystery|reveal|unlock/i.test(html),
    has_intermittent_reinforcement: /streak|combo|bonus.?day/i.test(html),
    has_manipulative_defaults: /pre.?checked|pre.?selected|default.?opt/i.test(html),
    has_roach_motel: /cancel.*difficult|unsubscribe.*link/i.test(html),
    page_url: url,
  };
}

// ── Fairness computation ──────────────────────────────────────────────────────

function computeFairnessFromSIA(siaResults, overallRiskScore) {
  const groups = [
    { id: "children", label: "Children (≤12)", flagIds: ["AIO-A2"] },
    { id: "adolescents", label: "Adolescents (13–17)", flagIds: ["AIO-A1", "AIO-A2"] },
    { id: "young_adults", label: "Young Adults (18–29)", flagIds: ["AIO-Y1"] },
    { id: "older_adults", label: "Older Adults (65+)", flagIds: ["AIO-O1", "AIO-O2"] },
    { id: "low_digital_literacy", label: "Low Digital Literacy Users", flagIds: ["DD-2A", "DD-2B", "DD-2C"] },
    { id: "low_connectivity", label: "Low-Connectivity Users", flagIds: ["DD-1A", "DD-1B", "DD-1C"] },
    { id: "racialized_communities", label: "Racialized Communities", flagIds: ["RSIO-R1", "RSIO-R2", "RSIO-R3", "RSIO-R4"] },
  ];

  return groups.map((group) => {
    const groupScores = group.flagIds.map(id => siaResults.scores[id] ?? 0);
    const avgScore = groupScores.length > 0 ? Math.round(groupScores.reduce((a, b) => a + b, 0) / groupScores.length) : 0;
    const confirmedCount = group.flagIds.filter(id => siaResults.confirmed[id]).length;
    const severity = confirmedCount >= 2 ? "high" : confirmedCount === 1 ? "moderate" : "low";
    return {
      group_id: group.id,
      group_label: group.label,
      avg_sia_score: avgScore,
      confirmed_flags: confirmedCount,
      total_flags: group.flagIds.length,
      severity,
      flag_details: group.flagIds.map(id => ({
        flag_id: id,
        score: siaResults.scores[id] ?? 0,
        confirmed: siaResults.confirmed[id] ?? false,
        severity: siaResults.severity[id] ?? "low",
      })),
    };
  });
}

// ── AlgorithmFlag records from SIA results ───────────────────────────────────

function buildAlgorithmFlags(siaResults, assessmentId, websiteUrl, actorEmail) {
  const flags = [];
  const allFlags = [...AIO_TRIGGERS, ...DDIO_FLAGS, ...RSIO_FLAGS];
  const now = new Date().toISOString();

  for (const flag of allFlags) {
    const score = siaResults.scores[flag.id] ?? 0;
    if (!siaResults.confirmed[flag.id]) continue;

    const riskScore = score;
    const riskTier = riskScore >= 80 ? 'critical' : riskScore >= 60 ? 'high' : riskScore >= 35 ? 'medium' : 'low';

    flags.push({
      actor_email: actorEmail,
      actor_role: 'assessor',
      flag_type: 'policy_violation',
      risk_score: riskScore,
      risk_tier: riskTier,
      confidence: Math.round(60 + riskScore * 0.3),
      reason_codes: JSON.stringify([
        `SIA Flag ${flag.id}: ${flag.label}`,
        `Trigger: ${flag.trigger}`,
        `HPA Design Feature: ${flag.hpa?.design_feature || 'N/A'}`,
        `HPA Vulnerability: ${flag.hpa?.structural_vulnerability || 'N/A'}`,
        `HPA Harm Outcome: ${flag.hpa?.likely_harm_outcome || 'N/A'}`,
        `Website: ${websiteUrl}`,
        `Assessment ID: ${assessmentId}`,
      ]),
      signals: JSON.stringify([{
        sia_flag_id: flag.id,
        sia_flag_label: flag.label,
        sia_score: score,
        sia_severity: siaResults.severity[flag.id],
        website_url: websiteUrl,
      }]),
      time_trend: 'new',
      related_entity_type: 'Assessment',
      related_entity_id: assessmentId,
      detected_at: now,
      rule_version: 'SIA-1.0.0',
      review_status: 'pending',
      environment: 'production',
    });
  }

  return flags;
}

// ── Main handler ──────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const { assessmentId } = await req.json();
    if (!assessmentId) return Response.json({ error: 'assessmentId is required' }, { status: 400 });

    const assessment = await base44.asServiceRole.entities.Assessment.get(assessmentId);
    if (!assessment) return Response.json({ error: 'Assessment not found' }, { status: 404 });

    const rawUrl = assessment.primary_url;
    if (!rawUrl) return Response.json({ error: 'This assessment has no primary URL' }, { status: 400 });

    let normalizedUrl = rawUrl.trim();
    if (!/^https?:\/\//i.test(normalizedUrl)) normalizedUrl = 'https://' + normalizedUrl;

    let baseUrl;
    try { baseUrl = new URL(normalizedUrl); } catch {
      return Response.json({ error: 'Invalid URL in assessment' }, { status: 400 });
    }

    const bareHost = baseUrl.hostname.replace(/^www\./, '');
    const allowedHostnames = new Set([bareHost, `www.${bareHost}`]);
    const origin = baseUrl.origin;

    // Crawl pages
    const visited = new Set();
    const queue = [{ url: origin + '/', depth: 0 }];
    const pages = [];
    const allSignals = [];
    const crawlStart = Date.now();

    while (queue.length > 0 && pages.length < MAX_PAGES && (Date.now() - crawlStart) < MAX_CRAWL_MS) {
      const { url: currentUrl, depth } = queue.shift();
      if (visited.has(currentUrl)) continue;
      visited.add(currentUrl);

      const res = await safeFetch(currentUrl, 10000);
      if (!res) continue;

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('text/html')) continue;

      let html = '';
      try { html = await res.text(); } catch { continue; }
      if (html.includes('challenges.cloudflare.com')) continue;

      const text = extractText(html);
      const metaSignals = extractMetaSignals(html, currentUrl);
      allSignals.push(metaSignals);
      pages.push({ url: currentUrl, depth, text, status: res.status });

      if (depth < 2) {
        const links = extractLinks(html, currentUrl, allowedHostnames);
        for (const link of links) {
          if (!visited.has(link)) queue.push({ url: link, depth: depth + 1 });
        }
      }
    }

    if (pages.length === 0) {
      return Response.json({ error: 'Could not crawl any pages from this website. It may be blocking automated access.' }, { status: 400 });
    }

    // Aggregate structural signals
    const aggregatedSignals = {};
    const signalKeys = Object.keys(allSignals[0] || {}).filter(k => k !== 'page_url');
    for (const key of signalKeys) {
      const count = allSignals.filter(s => s[key] === true).length;
      aggregatedSignals[key] = { detected: count > 0, pages_affected: count };
    }

    // Derive crawler metrics for SIA scoring
    let detectedSignals = null;
    if (assessment.detected_signals) {
      try { detectedSignals = JSON.parse(assessment.detected_signals); } catch { detectedSignals = null; }
    }
    const aeaCount = detectedSignals?.aea?.length ?? 0;
    const aisCount = detectedSignals?.ais?.length ?? 0;
    const spiCount = detectedSignals?.spi?.length ?? 0;

    // Structural signal boosts
    const structuralUrgency = (aggregatedSignals.has_urgency_language?.detected ? 1 : 0) + (aggregatedSignals.has_countdown_timer?.detected ? 1 : 0);
    const structuralBurden = (aggregatedSignals.has_push_notifications?.detected ? 1 : 0) + (aggregatedSignals.has_infinite_scroll?.detected ? 1 : 0) + (aggregatedSignals.has_variable_reward?.detected ? 1 : 0);

    // Synthetic API score
    const syntheticAPI = Math.min(100, (aeaCount * 5) + (aisCount * 8) + (spiCount * 6) + (structuralUrgency * 10) + (structuralBurden * 8));

    const crawlerMetrics = {
      aea_signals: aeaCount,
      ais_signals: aisCount,
      spi_signals: spiCount,
      total_signals: aeaCount + aisCount + spiCount,
      pages_crawled: pages.length,
      has_robots_txt: false,
      has_sitemap: false,
    };

    // Run SIA scoring
    const siaResults = scoreSIAFlags({ platform: 'Website', api: syntheticAPI, crawlerMetrics });

    // Compute fairness breakdown
    const fairnessBreakdown = computeFairnessFromSIA(siaResults, syntheticAPI);

    // Build all SIA flag objects
    const allSIAFlags = [...AIO_TRIGGERS, ...DDIO_FLAGS, ...RSIO_FLAGS].map(flag => ({
      flag_id: flag.id,
      label: flag.label,
      category: flag.category || (flag.id.startsWith('AIO') ? 'AIO' : flag.id.startsWith('DD') ? 'DDIO' : 'RSIO'),
      trigger: flag.trigger,
      score: siaResults.scores[flag.id] ?? 0,
      confirmed: siaResults.confirmed[flag.id] ?? false,
      severity: siaResults.severity[flag.id] ?? 'low',
      hpa: flag.hpa,
    }));

    // Persist algorithm flags
    const algorithmFlags = buildAlgorithmFlags(siaResults, assessmentId, normalizedUrl, user.email);
    for (const flag of algorithmFlags) {
      await base44.asServiceRole.entities.AlgorithmFlag.create(flag);
    }

    // Build text sample for LLM
    const textSample = pages.slice(0, 8).map(p => `[${p.url}]\n${p.text}`).join('\n\n---\n\n');

    // LLM analysis — declared before the call to avoid ReferenceError
    let llmResult = {
      overall_risk_score: syntheticAPI,
      risk_tier: syntheticAPI >= 75 ? 'critical' : syntheticAPI >= 50 ? 'high' : syntheticAPI >= 25 ? 'medium' : 'low',
      executive_summary: 'Automated structural analysis completed. AI narrative analysis unavailable.',
      detected_patterns: [],
      attention_burden_assessment: { score: syntheticAPI, primary_contributors: [], narrative: 'Based on structural signals only.' },
      recommendations: [],
    };

    try {
      llmResult = await base44.integrations.Core.InvokeLLM({
        model: 'claude_sonnet_4_6',
        prompt: `You are a CAS (Cognitive Attentional Standard) algorithm detection analyst. Analyze the following website content crawled from "${normalizedUrl}" for signs of:
1. Algorithmic manipulation of user attention or behavior
2. Dark patterns (manipulative UX/UI design)
3. Attention burden (excessive cognitive load imposed on users)
4. Intermittent reinforcement loops (variable reward mechanisms)
5. Behavioral nudging or coercion
6. Attention capture mechanisms that bypass user consent
7. Data collection dark patterns
8. Social pressure mechanisms (urgency, scarcity, social proof manipulation)

We ran automated structural signal detection and found these patterns across ${pages.length} pages:
${JSON.stringify(aggregatedSignals, null, 2)}

SIA Sociological Impact scan found ${algorithmFlags.length} confirmed flags with a synthetic API score of ${syntheticAPI}/100.

Crawled website text content (sample):
${textSample}

Provide a thorough expert analysis. Be specific and cite evidence from the content where possible. Rate overall manipulation risk from 0–100.`,
        response_json_schema: {
          type: 'object',
          properties: {
            overall_risk_score: { type: 'number', description: 'Overall algorithmic manipulation risk score 0–100' },
            risk_tier: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
            executive_summary: { type: 'string' },
            detected_patterns: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  pattern_name: { type: 'string' },
                  category: { type: 'string', enum: ['dark_pattern', 'attention_burden', 'algorithmic_manipulation', 'behavioral_coercion', 'intermittent_reinforcement', 'social_pressure', 'data_dark_pattern', 'other'] },
                  description: { type: 'string' },
                  evidence: { type: 'string' },
                  severity: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
                  affected_pages: { type: 'number' }
                },
                required: ['pattern_name', 'category', 'description', 'severity']
              }
            },
            attention_burden_assessment: {
              type: 'object',
              properties: {
                score: { type: 'number', description: '0–100, higher = more burden' },
                primary_contributors: { type: 'array', items: { type: 'string' } },
                narrative: { type: 'string' }
              },
              required: ['score', 'primary_contributors', 'narrative']
            },
            recommendations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  priority: { type: 'string', enum: ['immediate', 'short_term', 'long_term'] },
                  recommendation: { type: 'string' }
                },
                required: ['priority', 'recommendation']
              }
            }
          },
          required: ['overall_risk_score', 'risk_tier', 'executive_summary', 'detected_patterns', 'attention_burden_assessment', 'recommendations']
        }
      });
    } catch (llmError) {
      console.error('LLM analysis failed, using structural fallback:', llmError.message);
    }

    // ── ASM Scoring ────────────────────────────────────────────────────────────
    const asmSafeguardFreq = Math.min(10, (syntheticAPI / 100) * 10);
    const asmVolatility = Math.min(10, (structuralBurden * 1.5 + structuralUrgency) / 2);
    const asmRecovery = Math.max(0, 10 - (syntheticAPI / 100) * 8);

    const safeguardEffectiveness = syntheticAPI > 0 ? (asmSafeguardFreq / 10) * (syntheticAPI / 100) * 20 : 0;
    const stabilityBonus = (1 - asmVolatility / 10) * 25;
    const recoveryContribution = (asmRecovery / 10) * 30;
    const behaviorDepth = [20, 40, 55, 70, 85].filter(t => syntheticAPI >= t).length;
    const adaptationScore = (behaviorDepth / 5) * 15;
    const collapsePenalty = syntheticAPI > 80 && asmRecovery < 3 ? -15 : 0;
    const asmScore = Math.max(0, Math.min(100, Math.round((safeguardEffectiveness + stabilityBonus + recoveryContribution + adaptationScore + collapsePenalty) * 10) / 10));

    const triggeredBehaviors = [];
    if (syntheticAPI >= 20) triggeredBehaviors.push("selective_exposure");
    if (syntheticAPI >= 40) triggeredBehaviors.push("muting");
    if (syntheticAPI >= 55) triggeredBehaviors.push("avoidance");
    if (syntheticAPI >= 70) triggeredBehaviors.push("disengagement");
    if (syntheticAPI >= 85) triggeredBehaviors.push("withdrawal");

    const reportData = {
      ...llmResult,
      structural_signals: aggregatedSignals,
      sia_scoring: {
        synthetic_api_score: syntheticAPI,
        flags: allSIAFlags,
        confirmed_flag_count: algorithmFlags.length,
        algorithm_flags_created: algorithmFlags.length,
      },
      asm_scoring: {
        synthetic_api_score: syntheticAPI,
        asm_score: asmScore,
        triggered_behaviors: triggeredBehaviors,
        safeguard_activation_frequency: Math.round(asmSafeguardFreq * 10) / 10,
        attention_load_volatility: Math.round(asmVolatility * 10) / 10,
        recovery_score: Math.round(asmRecovery * 10) / 10,
      },
      fairness_breakdown: fairnessBreakdown,
      pages_crawled: pages.length,
      website_url: normalizedUrl,
      organization_name: assessment.organization_name,
      assessment_id: assessmentId,
      analyzed_at: new Date().toISOString(),
    };

    // Compact report for storage (entity field size limits)
    const compactReport = {
      overall_risk_score: reportData.overall_risk_score,
      risk_tier: reportData.risk_tier,
      executive_summary: reportData.executive_summary,
      pages_crawled: reportData.pages_crawled,
      website_url: reportData.website_url,
      organization_name: reportData.organization_name,
      assessment_id: reportData.assessment_id,
      analyzed_at: reportData.analyzed_at,
      attention_burden_assessment: reportData.attention_burden_assessment,
      detected_patterns: (reportData.detected_patterns || []).slice(0, 10).map(p => ({
        pattern_name: p.pattern_name,
        category: p.category,
        severity: p.severity,
        description: p.description ? p.description.slice(0, 300) : "",
        affected_pages: p.affected_pages,
      })),
      recommendations: (reportData.recommendations || []).slice(0, 10),
      structural_signals: reportData.structural_signals,
      sia_scoring: {
        synthetic_api_score: reportData.sia_scoring?.synthetic_api_score,
        confirmed_flag_count: reportData.sia_scoring?.confirmed_flag_count,
        algorithm_flags_created: reportData.sia_scoring?.algorithm_flags_created,
        flags: (reportData.sia_scoring?.flags || []).map(f => ({
          flag_id: f.flag_id, label: f.label, category: f.category,
          score: f.score, confirmed: f.confirmed, severity: f.severity,
        })),
      },
      asm_scoring: reportData.asm_scoring,
      fairness_breakdown: (reportData.fairness_breakdown || []).map(g => ({
        group_id: g.group_id, group_label: g.group_label,
        avg_sia_score: g.avg_sia_score, confirmed_flags: g.confirmed_flags,
        total_flags: g.total_flags, severity: g.severity,
      })),
    };

    // Auto-save report to assessment
    await base44.asServiceRole.entities.Assessment.update(assessmentId, {
      algorithm_detection_report: JSON.stringify(compactReport),
    });

    return Response.json({ success: true, report: reportData });

  } catch (error) {
    console.error('analyzeWebsiteAlgorithm error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});