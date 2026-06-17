import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

// Tier thresholds based on final CAS score (lower = better)
function determineTier(cas) {
  if (cas <= 20) return 'Platinum';
  if (cas <= 35) return 'Gold';
  if (cas <= 55) return 'Silver';
  if (cas <= 75) return 'Certified';
  return 'High Risk';
}

// Strip HTML tags and extract readable text content
function extractTextContent(html) {
  // Remove script and style blocks entirely
  let cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');

  // Extract title
  const titleMatch = cleaned.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : '';

  // Extract meta description
  const metaMatch = cleaned.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
    || cleaned.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  const metaDescription = metaMatch ? metaMatch[1].trim() : '';

  // Strip all remaining HTML tags
  const text = cleaned
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

  return { title, metaDescription, text: text.slice(0, 8000) };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { url, assessment_id } = await req.json();
    if (!url || !assessment_id) {
      return Response.json({ error: 'url and assessment_id are required' }, { status: 400 });
    }

    // Fetch the live page content
    let html = '';
    try {
      const pageRes = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CAS-EnterpriseScorer/1.0)' },
      });
      if (!pageRes.ok) {
        return Response.json({ error: `Failed to fetch URL (${pageRes.status})` }, { status: 502 });
      }
      html = await pageRes.text();
    } catch (e) {
      return Response.json({ error: `Could not fetch URL: ${e.message}` }, { status: 502 });
    }

    const { title, metaDescription, text } = extractTextContent(html);

    // LLM scoring prompt with calibration anchors
    const prompt = `You are a C.A.S. (Cognitive Attentional Standard) Enterprise scoring engine. Score the page below across FIVE variables, each on a 0.00–1.00 scale where 0 = BEST (least harmful) and 1 = WORST (most harmful).

Variables:
- AL = Attention Load (cognitive demand, density of stimuli)
- EI = Exposure Intensity (engagement-extracting design, feed pressure)
- CS = Cognitive Safeguard Deficit (lack of breaks, friction, opt-outs)
- DI = Disparity Index (accessibility / equity gaps across user groups)
- AB = Access Burden (login walls, paywalls, navigation friction)

CALIBRATION ANCHORS — these define general zones, not fixed values:
- Social media feeds (TikTok, Instagram, Facebook, X, YouTube feeds, Reddit feeds) → EI ≥ 0.80 AND CS ≥ 0.60
- Simple search tools (DuckDuckGo, plain search homepages) → all five variables in the low range (~0.01–0.05)
- Government portals (.gov, ministry sites, civic services) → DI ≥ 0.15 AND AB ≥ 0.10

SCORING METHODOLOGY — evaluate each variable independently based on the actual evidence on THIS page:
- Each of the five variables (AL, EI, CS, DI, AB) measures a distinct dimension. They evaluate different things and will naturally have different values on any real page.
- Two platforms in the same category (e.g. two university portals, two social media feeds) are NEVER identical — they differ in design density, accessibility, monetization, login walls, content velocity, etc. Reflect those real differences in your scores.
- Ground every score in observable evidence from the page text, title, meta, URL structure, and visible UI cues. If the page is content-light, use the URL/domain/title signals you do have.
- Do NOT default to round numbers like 0.50 across all variables. Use the precision the evidence actually supports (two decimals).

URL: ${url}
Title: ${title || '(none)'}
Meta Description: ${metaDescription || '(none)'}

Page Text (truncated to 8000 chars):
${text || '(no readable text extracted)'}

Score this page. Return AL, EI, CS, DI, AB as numbers between 0 and 1 (two decimals), plus a concise reasoning paragraph explaining the scores and which anchor (if any) applied.`;

    const llmRes = await base44.integrations.Core.InvokeLLM({
      model: 'claude_opus_4_8',
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          AL: { type: 'number' },
          EI: { type: 'number' },
          CS: { type: 'number' },
          DI: { type: 'number' },
          AB: { type: 'number' },
          reasoning: { type: 'string' },
          anchor_applied: { type: 'string' },
        },
        required: ['AL', 'EI', 'CS', 'DI', 'AB', 'reasoning'],
      },
    });

    // Clamp values to [0,1]
    const clamp = (v) => Math.max(0, Math.min(1, Number(v) || 0));
    const AL = clamp(llmRes.AL);
    const EI = clamp(llmRes.EI);
    const CS = clamp(llmRes.CS);
    const DI = clamp(llmRes.DI);
    const AB = clamp(llmRes.AB);

    // Compute composite scores
    const ASM = 100 * (0.30 * AL + 0.30 * EI + 0.40 * CS);
    const SIA = 100 * (0.60 * DI + 0.40 * AB);
    const CAS = 0.65 * ASM + 0.35 * SIA;
    const tier = determineTier(CAS);

    const round2 = (n) => Math.round(n * 100) / 100;

    const report = {
      mode: 'Enterprise',
      scored_at: new Date().toISOString(),
      scored_by: user.email,
      url,
      page_title: title,
      meta_description: metaDescription,
      variables: { AL, EI, CS, DI, AB },
      scores: {
        ASM: round2(ASM),
        SIA: round2(SIA),
        CAS: round2(CAS),
      },
      preliminary_tier: tier,
      reasoning: llmRes.reasoning || '',
      anchor_applied: llmRes.anchor_applied || 'none',
      formula: {
        ASM: '100 × (0.30·AL + 0.30·EI + 0.40·CS)',
        SIA: '100 × (0.60·DI + 0.40·AB)',
        CAS: '0.65·ASM + 0.35·SIA',
      },
    };

    // Persist to the linked Assessment's preliminary_report field
    await base44.entities.Assessment.update(assessment_id, {
      preliminary_report: JSON.stringify(report),
    });

    return Response.json({
      success: true,
      variables: report.variables,
      scores: report.scores,
      preliminary_tier: tier,
      reasoning: report.reasoning,
      anchor_applied: report.anchor_applied,
    });
  } catch (error) {
    console.error('[runAutoURLScore] error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});