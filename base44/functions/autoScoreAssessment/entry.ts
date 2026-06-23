import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const CAS_FRAMEWORK_DOCS = [
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/0ae61b60f_TheAttentionSafeguardModelsFramework.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/d6d78e9ac_CASSOCIOLOGICALIMPACTBuild.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/38c691f6a_ConceptualRegistryDocuments.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/4ea93bdef_DigitalDivideImpactOverlay.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/8ff472486_HPA.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/4f1b7288c_SociologicalImpactAssessment.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/ead7a0874_whatisasm.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/c2a3498dc_CASAssessmentPlatformArchitectureOverview.pdf",
];

/**
 * ARCHITECTURE RULE:
 * LLM = Evidence Extraction + Narrative only.
 * The LLM reads crawl data, signals, and evidence, then outputs:
 *   - A qualitative finding per sub-metric: "low" | "moderate" | "high"
 *   - A brief evidence narrative per sub-metric
 *   - An overall rationale summary
 *
 * Code = All Mathematics.
 * This function maps qualitative findings → numeric values deterministically.
 * All weighted formulas (AEA, AIS, SPI) remain in casScoring.js on the frontend.
 */

// Deterministic level → numeric value mappings (code does all math, never the LLM)
const AEA_LEVEL_MAP = { low: 20, moderate: 50, high: 80 };   // higher = more equitable
const AIS_LEVEL_MAP = { low: 20, moderate: 50, high: 80 };   // higher = more bias
const SPI_LEVEL_MAP = { low: 20, moderate: 50, high: 80 };   // higher = more pressure

function levelToValue(level, map) {
  return map[level?.toLowerCase()] ?? map.moderate;
}

const AEA_SUBMETRICS = [
  { key: "AGD", label: "Attention Group Distribution", description: "How equitably attention-demanding features are distributed across all user groups. Look for evidence of personalization that concentrates engagement on specific user segments." },
  { key: "CDV", label: "Content Diversity Visibility", description: "Whether diverse content types receive equitable algorithmic visibility, or whether certain categories are systematically suppressed or amplified." },
  { key: "EDB", label: "Engagement Distribution Balance", description: "Whether engagement mechanics (reactions, sharing, comments) are balanced across demographics and content categories." },
  { key: "ADI", label: "Amplification Disparity Index", description: "Whether amplification mechanisms (recommendations, trending, boosting) treat content and creators equitably regardless of demographics." },
];

const AIS_SUBMETRICS = [
  { key: "OAB", label: "Outcome Allocation Bias", description: "Evidence of bias in how outcomes (visibility, reach, monetization) are allocated across user groups." },
  { key: "RDI", label: "Representational Disparity Index", description: "Disparity in representation of different user groups in surfaced content and system defaults." },
  { key: "IEB", label: "Interaction Exposure Bias", description: "Whether certain groups are exposed to systematically different content or friction through interaction patterns." },
  { key: "VSB", label: "Visibility Suppression Bias", description: "Evidence of unjustified suppression of content or users from certain demographic or ideological groups." },
  { key: "TLI", label: "Transparency Limitation Index", description: "Degree to which the system fails to disclose algorithmic decision-making or provides inadequate controls to users." },
];

const SPI_SUBMETRICS = [
  { key: "ERP", label: "Engagement Reinforcement Pressure", description: "Presence of compulsive engagement loops: streaks, variable reward schedules, like/reaction counters, autoplay." },
  { key: "SMP", label: "Social Metric Pressure", description: "Visible social metrics (follower counts, likes, share counts) that create social comparison pressure on users." },
  { key: "NCF", label: "Norm Conformity Force", description: "Design features that push users toward conforming to platform behavioral norms (trending, popular now, suggested actions)." },
  { key: "FOMO", label: "Fear of Missing Out Index", description: "Ephemerality, countdown timers, 'X people are watching', scarcity cues, or other FOMO-exploitation mechanics." },
  { key: "RPI", label: "Reputation Pressure Index", description: "Reputation mechanisms that create harmful social pressure: public scores, rankings, shaming signals, or peer validation requirements." },
];

function buildEvidenceSchema(submetrics) {
  const properties = {};
  for (const m of submetrics) {
    properties[m.key] = {
      type: 'object',
      properties: {
        level: { type: 'string', enum: ['low', 'moderate', 'high'] },
        evidence: { type: 'string' },
      },
      required: ['level', 'evidence'],
    };
  }
  return {
    type: 'object',
    properties: {
      findings: { type: 'object', properties, required: submetrics.map(m => m.key) },
      rationale: { type: 'string' },
    },
    required: ['findings', 'rationale'],
    additionalProperties: false,
  };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { assessment_id, form_type } = await req.json();
    if (!assessment_id || !form_type) {
      return Response.json({ error: 'assessment_id and form_type required' }, { status: 400 });
    }

    const assessment = await base44.entities.Assessment.get(assessment_id);
    if (!assessment) return Response.json({ error: 'Assessment not found' }, { status: 404 });

    // Build evidence context from crawler data and signals
    let crawlerSummary = '';
    if (assessment.crawler_data) {
      try {
        const cd = typeof assessment.crawler_data === 'string' ? JSON.parse(assessment.crawler_data) : assessment.crawler_data;
        const pageCount = cd?.pages?.length || 0;
        const sampleTexts = (cd?.pages || []).slice(0, 8).map(p => `[${p.url || ''}] ${p.text || p.title || ''}`).join('\n').substring(0, 1200);
        crawlerSummary = `Pages scanned: ${pageCount}\nSample page content:\n${sampleTexts}`;
      } catch {}
    }

    let signalsSummary = '';
    if (assessment.detected_signals) {
      try {
        const ds = typeof assessment.detected_signals === 'string' ? JSON.parse(assessment.detected_signals) : assessment.detected_signals;
        signalsSummary = JSON.stringify(ds).substring(0, 800);
      } catch {}
    }

    const systemContext = `
SYSTEM BEING ASSESSED:
- Organization: ${assessment.organization_name}
- System/Product: ${assessment.system_product_name}
- Type: ${assessment.system_type}
- URL: ${assessment.primary_url}
- Scope: ${assessment.scope_description}
- Included components: ${assessment.included_components}
- Excluded components: ${assessment.excluded_components}

CRAWLER DATA:
${crawlerSummary || 'No crawler data available'}

DETECTED SIGNALS:
${signalsSummary || 'None'}
    `.trim();

    let submetrics, levelMap, formLabel, prompt, schema;

    if (form_type === 'AEA') {
      submetrics = AEA_SUBMETRICS;
      levelMap = AEA_LEVEL_MAP;
      formLabel = 'AEA (Attention Equity Assessment)';
      prompt = `You are a CAS (Cognitive Attentional Standard) evidence analyst. Your ONLY job is to extract evidence from the system data and produce qualitative findings. You do NOT calculate scores — that is handled by the scoring engine separately.

${systemContext}

For each of the following ${formLabel} sub-metrics, examine the available evidence (crawler data, detected signals, system design, scope) and produce:
1. A qualitative finding: "low" (equitable / good), "moderate" (mixed evidence), or "high" (inequitable / problematic)
2. A concise evidence-based narrative explaining what specific design features, content patterns, or signals led to this finding

Sub-metrics to analyze:
${submetrics.map(m => `- ${m.key} (${m.label}): ${m.description}`).join('\n')}

Also write an overall rationale summarizing your evidence findings across all sub-metrics.

IMPORTANT: Do not compute weighted averages or final scores. Only extract and narrate evidence.`;
    } else if (form_type === 'AIS') {
      submetrics = AIS_SUBMETRICS;
      levelMap = AIS_LEVEL_MAP;
      formLabel = 'AIS (Algorithmic Inequity Score)';
      prompt = `You are a CAS (Cognitive Attentional Standard) evidence analyst. Your ONLY job is to extract evidence and produce qualitative findings. You do NOT calculate scores — the scoring engine handles all mathematics.

${systemContext}

For each of the following ${formLabel} sub-metrics, examine the available evidence and produce:
1. A qualitative finding: "low" (low bias / equitable), "moderate" (some bias present), or "high" (significant bias detected)
2. A concise evidence-based narrative citing specific patterns, design features, or signals that support your finding

Sub-metrics to analyze:
${submetrics.map(m => `- ${m.key} (${m.label}): ${m.description}`).join('\n')}

Also identify the highest-burden user group most affected by the inequities you observed, and write an overall rationale.

IMPORTANT: Do not compute weighted averages or final scores. Only extract and narrate evidence.`;

      // AIS needs highest_burden_group in schema
      const baseSchema = buildEvidenceSchema(submetrics);
      baseSchema.properties.highest_burden_group = { type: 'string' };
      baseSchema.required.push('highest_burden_group');
      schema = baseSchema;
    } else if (form_type === 'SPI') {
      submetrics = SPI_SUBMETRICS;
      levelMap = SPI_LEVEL_MAP;
      formLabel = 'SPI (Social Pressure Index)';
      prompt = `You are a CAS (Cognitive Attentional Standard) evidence analyst. Your ONLY job is to extract evidence and produce qualitative findings. You do NOT calculate scores — the scoring engine handles all mathematics.

${systemContext}

For each of the following ${formLabel} sub-metrics, examine the available evidence and produce:
1. A qualitative finding: "low" (low pressure / compliant), "moderate" (some pressure present), or "high" (high coercive pressure)
2. A concise evidence-based narrative citing the specific design patterns or dark patterns you observed

Sub-metrics to analyze:
${submetrics.map(m => `- ${m.key} (${m.label}): ${m.description}`).join('\n')}

Also write an overall rationale summarizing your evidence findings.

IMPORTANT: Do not compute weighted averages or final scores. Only extract and narrate evidence.`;
    } else {
      return Response.json({ error: 'Invalid form_type. Must be AEA, AIS, or SPI.' }, { status: 400 });
    }

    if (!schema) schema = buildEvidenceSchema(submetrics);

    // LLM: Evidence Extraction + Narrative ONLY
    const llmResult = await base44.integrations.Core.InvokeLLM({
      prompt,
      file_urls: CAS_FRAMEWORK_DOCS,
      model: 'gpt_5_4',
      response_json_schema: schema,
    });

    // Code: Convert qualitative findings → numeric values (ALL MATH IS HERE, not in LLM)
    const scores = {};
    for (const m of submetrics) {
      const finding = llmResult.findings?.[m.key];
      scores[m.key] = levelToValue(finding?.level, levelMap);
    }

    // Build per-metric narrative for display
    const narratives = {};
    for (const m of submetrics) {
      narratives[m.key] = llmResult.findings?.[m.key]?.evidence || '';
    }

    const result = {
      scores,
      narratives,
      rationale: llmResult.rationale || '',
      ...(form_type === 'AIS' && { highest_burden_group: llmResult.highest_burden_group || '' }),
    };

    return Response.json({ success: true, result });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});