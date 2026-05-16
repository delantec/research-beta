/**
 * analyzeWebsiteAlgorithm
 * Crawls a website URL from a given Assessment and uses AI to detect
 * algorithmic manipulation, dark patterns, and attention burden signals.
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const MAX_PAGES = 15;
const MAX_CRAWL_MS = 45000;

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
      if (allowedHostnames.has(abs.hostname)) {
        links.push(abs.href.split('?')[0].split('#')[0]);
      }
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
  const signals = {};
  signals.has_infinite_scroll = /infinite.?scroll|loadMore|load.?more/i.test(html);
  signals.has_autoplay = /autoplay/i.test(html);
  signals.has_push_notifications = /push.?notif|requestPermission/i.test(html);
  signals.has_countdown_timer = /countdown|timer|time.?left|expires.?in/i.test(html);
  signals.has_social_proof = /people.?viewing|others.?looking|trending|popular.?now/i.test(html);
  signals.has_urgency_language = /limited.?time|act.?now|don't.?miss|hurry|today.?only/i.test(html);
  signals.has_hidden_costs = /fees.?may.?apply|plus.?fees|additional.?charges/i.test(html);
  signals.has_forced_continuity = /subscription|auto.?renew|recurring/i.test(html);
  signals.has_misdirection = /confirm.?shaming|no.?thanks|i.?don't.?want/i.test(html);
  signals.has_attention_capture = /notification.?badge|unread|you.?have.?\d/i.test(html);
  signals.has_variable_reward = /surprise|mystery|reveal|unlock/i.test(html);
  signals.has_intermittent_reinforcement = /streak|combo|bonus.?day/i.test(html);
  signals.has_manipulative_defaults = /pre.?checked|pre.?selected|default.?opt/i.test(html);
  signals.has_roach_motel = /cancel.*difficult|unsubscribe.*link/i.test(html);
  signals.page_url = url;
  return signals;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const { assessmentId } = await req.json();
    if (!assessmentId) {
      return Response.json({ error: 'assessmentId is required' }, { status: 400 });
    }

    const assessment = await base44.asServiceRole.entities.Assessment.get(assessmentId);
    if (!assessment) {
      return Response.json({ error: 'Assessment not found' }, { status: 404 });
    }

    const rawUrl = assessment.primary_url;
    if (!rawUrl) {
      return Response.json({ error: 'This assessment has no primary URL' }, { status: 400 });
    }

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

    // Aggregate structural signals across all pages
    const aggregatedSignals = {};
    const signalKeys = Object.keys(allSignals[0] || {}).filter(k => k !== 'page_url');
    for (const key of signalKeys) {
      const count = allSignals.filter(s => s[key] === true).length;
      aggregatedSignals[key] = { detected: count > 0, pages_affected: count };
    }

    // Build text sample for LLM
    const textSample = pages.slice(0, 8).map(p => `[${p.url}]\n${p.text}`).join('\n\n---\n\n');

    // LLM analysis
    const llmResult = await base44.integrations.Core.InvokeLLM({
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

We also ran automated structural signal detection and found these patterns across ${pages.length} pages:
${JSON.stringify(aggregatedSignals, null, 2)}

Crawled website text content (sample):
${textSample}

Provide a thorough, expert-level analysis in the JSON schema provided. Be specific and cite evidence from the content where possible. Rate overall manipulation risk from 0–100.`,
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

    const reportData = {
      ...llmResult,
      structural_signals: aggregatedSignals,
      pages_crawled: pages.length,
      website_url: normalizedUrl,
      organization_name: assessment.organization_name,
      assessment_id: assessmentId,
      analyzed_at: new Date().toISOString()
    };

    return Response.json({ success: true, report: reportData });

  } catch (error) {
    console.error('analyzeWebsiteAlgorithm error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});