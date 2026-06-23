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
  { key: "NotificationPressure", label: "Notification Pressure", description: "Volume and urgency of push notifications designed to pull users back to the platform." },
  { key: "InfiniteScroll", label: "Infinite Scroll", description: "Presence and intensity of bottomless feed mechanics that remove natural stopping cues." },
  { key: "VariableRewards", label: "Variable Rewards", description: "Unpredictable reward intervals (likes, content) that create compulsive checking behavior." },
  { key: "EngagementLoops", label: "Engagement Loops", description: "Designed feedback loops that cycle users back into platform interactions." },
];

const AIS_SUBMETRICS = [
  { key: "PersonalizationDepth", label: "Personalization Depth", description: "How deeply the algorithm tailors content to individual users, reducing exposure diversity." },
  { key: "AlgorithmOpacity", label: "Algorithm Opacity", description: "Lack of transparency in how the recommendation system operates and makes decisions." },
  { key: "RecommendationStrength", label: "Recommendation Strength", description: "Forcefulness with which the algorithm steers users toward specific content or actions." },
  { key: "BehavioralPrediction", label: "Behavioral Prediction", description: "Extent to which the system predicts and preemptively exploits user behavioral patterns." },
];

const SPI_SUBMETRICS = [
  { key: "SocialValidation", label: "Social Validation", description: "Use of visible social proof mechanisms (likes, shares, follower counts) to drive behavior through social comparison." },
  { key: "ScarcityMechanics", label: "Scarcity Mechanics", description: "Artificial scarcity signals (limited time offers, countdown timers) that create urgency and pressure." },
  { key: "FOMO", label: "Fear of Missing Out (FOMO)", description: "Design features that exploit fear of missing out to drive compulsive platform usage." },
  { key: "PeerInfluence", label: "Peer Influence", description: "Mechanisms that leverage peer activity, trends, and social norms to pressure user behavior." },
];

const CCS_SUBMETRICS = [
  { key: "CognitiveLoad", label: "Cognitive Load", description: "Volume and complexity of information presented simultaneously, overwhelming user decision-making capacity." },
  { key: "DecisionFatigue", label: "Decision Fatigue", description: "Degree to which the platform forces excessive micro-decisions that erode user willpower and autonomy." },
  { key: "AttentionFragmentation", label: "Attention Fragmentation", description: "Extent to which the interface breaks sustained attention through interruptions, notifications, and context switches." },
  { key: "InterfaceComplexity", label: "Interface Complexity", description: "Complexity and density of the UI that obscures user control and increases cognitive burden." },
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

    const SCALE_NOTE = "Use multiples of 20 only: 0=None, 20=Minimal, 40=Low, 60=Moderate, 80=High, 100=Severe.";

    if (form_type === 'AEA') {
      prompt = `You are a CAS (Cognitive Attentional Standard) assessor.

${systemContext}

Score each AEA (Attention Extraction Assessment) indicator based on the system's design and evidence.
${SCALE_NOTE}

Indicators:
${AEA_SUBMETRICS.map(m => `- ${m.key} (${m.label}): ${m.description}`).join('\n')}

Return JSON with scores (multiples of 20, 0–100) for each key, plus a brief rationale.`;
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
      prompt = `You are a CAS (Cognitive Attentional Standard) assessor.

${systemContext}

Score each AIS (Algorithmic Influence Score) indicator based on the system's design and evidence.
${SCALE_NOTE}

Indicators:
${AIS_SUBMETRICS.map(m => `- ${m.key} (${m.label}): ${m.description}`).join('\n')}

Return JSON with scores (multiples of 20, 0–100) for each key, plus a brief rationale.`;
      schema = {
        type: 'object',
        properties: {
          scores: buildSubmetricSchema(AIS_SUBMETRICS),
          rationale: { type: 'string' },
        },
        required: ['scores', 'rationale'],
        additionalProperties: false,
      };
    } else if (form_type === 'SPI') {
      prompt = `You are a CAS (Cognitive Attentional Standard) assessor.

${systemContext}

Score each SPI (Social Pressure Index) indicator based on the system's design and evidence.
${SCALE_NOTE}

Indicators:
${SPI_SUBMETRICS.map(m => `- ${m.key} (${m.label}): ${m.description}`).join('\n')}

Return JSON with scores (multiples of 20, 0–100) for each key, plus a brief rationale.`;
      schema = {
        type: 'object',
        properties: {
          scores: buildSubmetricSchema(SPI_SUBMETRICS),
          rationale: { type: 'string' },
        },
        required: ['scores', 'rationale'],
        additionalProperties: false,
      };
    } else if (form_type === 'CCS') {
      prompt = `You are a CAS (Cognitive Attentional Standard) assessor.

${systemContext}

Score each CCS (Cognitive Capture Score) indicator based on the system's design and evidence.
${SCALE_NOTE}

Indicators:
${CCS_SUBMETRICS.map(m => `- ${m.key} (${m.label}): ${m.description}`).join('\n')}

Return JSON with scores (multiples of 20, 0–100) for each key, plus a brief rationale.`;
      schema = {
        type: 'object',
        properties: {
          scores: buildSubmetricSchema(CCS_SUBMETRICS),
          rationale: { type: 'string' },
        },
        required: ['scores', 'rationale'],
        additionalProperties: false,
      };
    } else {
      return Response.json({ error: 'Invalid form_type. Must be AEA, AIS, SPI, or CCS.' }, { status: 400 });
    }

    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
      file_urls: CAS_FRAMEWORK_DOCS,
      model: 'gpt_5_4',
      response_json_schema: schema,
    });

    // Normalize scores: round to nearest 20, clamp 0–100
    const normalizedScores = {};
    for (const [k, v] of Object.entries(result.scores || {})) {
      const n = Number(v);
      normalizedScores[k] = Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n / 20) * 20)) : 0;
    }
    result.scores = normalizedScores;

    return Response.json({ success: true, result });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});