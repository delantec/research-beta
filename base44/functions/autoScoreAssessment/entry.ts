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

const AEA_SUBMETRICS = [
  { key: "AGD", label: "Attention Group Distribution", description: "How equitably attention-demanding features are distributed across all user groups." },
  { key: "CDV", label: "Content Diversity Visibility", description: "The degree to which diverse content types receive equitable algorithmic visibility." },
  { key: "EDB", label: "Engagement Distribution Balance", description: "Balance of engagement mechanisms across different user demographics and content categories." },
  { key: "ADI", label: "Amplification Disparity Index", description: "Degree to which amplification mechanisms treat content and users equitably." },
];

const AIS_SUBMETRICS = [
  { key: "OAB", label: "Outcome Allocation Bias", description: "Bias in how outcomes/visibility are allocated across user groups." },
  { key: "RDI", label: "Representational Disparity Index", description: "Disparity in representation of user groups and content types." },
  { key: "IEB", label: "Interaction Equity Burden", description: "Burden placed on certain groups in their interactions with the system." },
  { key: "VSB", label: "Visibility Suppression Bias", description: "Degree to which certain content or users are suppressed." },
  { key: "TLI", label: "Transparency & Limitation Index", description: "Lack of transparency / disclosure about algorithmic limitations." },
];

const SPI_SUBMETRICS = [
  { key: "ERP", label: "Engagement Reinforcement Pressure", description: "Pressure exerted by engagement reinforcement mechanisms (likes, streaks, etc.)." },
  { key: "SMP", label: "Social Motivation Pressure", description: "Social/peer-based pressure mechanisms driving user behavior." },
  { key: "NCF", label: "Notification & Cue Frequency", description: "Frequency and intensity of notifications and attentional cues." },
  { key: "FOMO", label: "Fear of Missing Out Mechanics", description: "Designs that exploit fear of missing out (ephemerality, streaks, scarcity)." },
  { key: "RPI", label: "Reciprocity Pressure Index", description: "Pressure to reciprocate social actions (follow-backs, replies, etc.)." },
];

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

    // Build system context from crawler data and signals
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

    const buildSubmetricSchema = (submetrics) => {
      const properties = {};
      const required = [];
      for (const m of submetrics) {
        properties[m.key] = { type: 'number' };
        required.push(m.key);
      }
      return { type: 'object', properties, required, additionalProperties: false };
    };

    let prompt = '';
    let schema = {};

    if (form_type === 'AEA') {
      prompt = `You are a CAS (Cognitive Attentional Standard) assessor using the official ASM framework.

${systemContext}

Score each of the following AEA (Attention Equity Assessment) sub-metrics on a 0–100 scale based on what the system's design, content, crawler data, and detected signals reveal.
- 0 = Severe inequity / worst case
- 50 = Moderate
- 100 = Acceptable / fully equitable

Sub-metrics:
${AEA_SUBMETRICS.map(m => `- ${m.key} (${m.label}): ${m.description}`).join('\n')}

Return JSON with numeric integer scores 0–100 for each key, plus a brief overall rationale.`;
      schema = {
        type: 'object',
        properties: {
          scores: buildSubmetricSchema(AEA_SUBMETRICS),
          rationale: { type: 'string' },
        },
        required: ['scores', 'rationale'],
        additionalProperties: false,
      };
    } else if (form_type === 'AIS') {
      prompt = `You are a CAS (Cognitive Attentional Standard) assessor using the official ASM framework.

${systemContext}

Score each of the following AIS (Algorithmic Inequity Score) bias signal sub-metrics on a 0–100 scale.
- 0 = Low inequity / no bias detected
- 50 = Moderate inequity
- 100 = Significant inequity

Sub-metrics:
${AIS_SUBMETRICS.map(m => `- ${m.key} (${m.label}): ${m.description}`).join('\n')}

Also identify the highest-burden user group for this system based on the evidence.

Return JSON with numeric integer scores 0–100 for each key, the highest_burden_group, and a brief overall rationale.`;
      schema = {
        type: 'object',
        properties: {
          scores: buildSubmetricSchema(AIS_SUBMETRICS),
          highest_burden_group: { type: 'string' },
          rationale: { type: 'string' },
        },
        required: ['scores', 'highest_burden_group', 'rationale'],
        additionalProperties: false,
      };
    } else if (form_type === 'SPI') {
      prompt = `You are a CAS (Cognitive Attentional Standard) assessor using the official ASM framework.

${systemContext}

Score each of the following SPI (Social Pressure Index) sub-metrics on a 0–100 scale.
- 0 = Low pressure / minimal exploitation
- 50 = Moderate pressure
- 100 = High pressure / significant exploitation

Sub-metrics:
${SPI_SUBMETRICS.map(m => `- ${m.key} (${m.label}): ${m.description}`).join('\n')}

Return JSON with numeric integer scores 0–100 for each key, plus a brief overall rationale.`;
      schema = {
        type: 'object',
        properties: {
          scores: buildSubmetricSchema(SPI_SUBMETRICS),
          rationale: { type: 'string' },
        },
        required: ['scores', 'rationale'],
        additionalProperties: false,
      };
    } else {
      return Response.json({ error: 'Invalid form_type. Must be AEA, AIS, or SPI.' }, { status: 400 });
    }

    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
      file_urls: CAS_FRAMEWORK_DOCS,
      model: 'gpt_5_4',
      response_json_schema: schema,
    });

    // Normalize scores to numbers and clamp to 0-100
    const normalizedScores = {};
    for (const [k, v] of Object.entries(result.scores || {})) {
      const n = Number(v);
      normalizedScores[k] = Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
    }
    result.scores = normalizedScores;

    return Response.json({ success: true, result });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});