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

const AEA_QUESTIONS = [
  // Attention Load
  "The system presents only information relevant to the current user task.",
  "Visual clutter or competing elements are minimised on each screen.",
  "The interface avoids simultaneous audio, motion, and text cues.",
  "Content density is calibrated to the user's context and device.",
  // Cognitive Continuity
  "Users can resume interrupted tasks without loss of context.",
  "Navigation paths are consistent and predictable across sessions.",
  "System state changes are clearly communicated to the user.",
  "Error recovery is straightforward and does not require restarting flows.",
  // Attentional Equity
  "The design accommodates users with varied attention capacities.",
  "No design feature disproportionately burdens a specific user group.",
  "Adjustable pacing or reading modes are available where relevant.",
  "Notifications and interruptions are controllable by the user.",
  // Transparency of Demand
  "The system accurately signals the effort required to complete each task.",
  "Time estimates or progress indicators are displayed where appropriate.",
  "Users are informed before entering high-demand interaction sequences.",
  "Consent mechanisms are simple, not buried in attention-intensive flows.",
];

const AIS_QUESTIONS = [
  "The system's attentional demands differ significantly across user groups.",
  "Users with lower digital literacy face disproportionate cognitive burden.",
  "Users with disabilities encounter additional attentional friction.",
  "Non-native speakers are exposed to higher linguistic processing loads.",
  "Older users face interface elements that increase attentional strain.",
  "Users on low-bandwidth connections experience degraded attentional experiences.",
  "The highest-burden group is identifiable through current analytics or research.",
  "Design decisions have been tested with the highest-burden group.",
  "Feedback from the highest-burden group has informed interface changes.",
  "The system has no mechanism to adapt to user-specific attentional needs.",
  "Attentional inequity is acknowledged in the system's governance documentation.",
  "There is an active plan to reduce attentional inequity within the next cycle.",
];

const SPI_ITEMS = [
  "A plain-language summary of attentional demands is published.",
  "Users can access a simplified interface or reduced-load mode.",
  "A user-facing accessibility statement addresses cognitive load.",
  "The system has undergone attentional usability testing.",
  "Findings from attentional testing are documented and acted upon.",
  "There is a named role responsible for attentional design governance.",
  "Attentional design standards are included in internal style guides.",
  "Notifications are opt-in or easily managed by the user.",
  "Dark patterns that exploit attentional vulnerabilities are absent.",
  "User research includes participants with varied attentional profiles.",
  "The system provides clear exit paths from high-demand flows.",
  "There is a documented process for handling attentional harm complaints.",
  "The system's attentional design is reviewed on a regular cycle.",
  "Attentional equity is embedded in the product roadmap.",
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

    let prompt = '';
    let schema = {};

    const buildScoresSchema = (count) => {
      const properties = {};
      const required = [];
      for (let i = 0; i < count; i++) {
        properties[String(i)] = { type: 'number' };
        required.push(String(i));
      }
      return { type: 'object', properties, required, additionalProperties: false };
    };

    if (form_type === 'AEA') {
      prompt = `You are a CAS (Cognitive Accessibility Standards) assessor using the official ASM framework.

${systemContext}

Score each of the following 16 AEA (Attention Exposure Assessment) questions on a scale of 1–5 based on what the system's design, content, and crawler data reveal.
- 1 = strongly disagree / not present
- 5 = strongly agree / fully present

Questions (indexed 0–15):
${AEA_QUESTIONS.map((q, i) => `${i}: ${q}`).join('\n')}

Return JSON: { "scores": { "0": <1-5>, "1": <1-5>, ..., "15": <1-5> }, "rationale": "brief overall rationale" }`;
      schema = {
        type: 'object',
        properties: {
          scores: buildScoresSchema(16),
          rationale: { type: 'string' },
        },
        required: ['scores', 'rationale'],
        additionalProperties: false,
      };
    } else if (form_type === 'AIS') {
      prompt = `You are a CAS (Cognitive Accessibility Standards) assessor using the official ASM framework.

${systemContext}

Score each of the following 12 AIS (Attention Inequity Score) questions on a scale of 0–5 based on the system's design and evidence.
- 0 = not at all
- 5 = fully/strongly applies

Also identify the highest-burden user group for this system based on the evidence.

Questions (indexed 0–11):
${AIS_QUESTIONS.map((q, i) => `${i}: ${q}`).join('\n')}

Return JSON: { "scores": { "0": <0-5>, ..., "11": <0-5> }, "highest_burden_group": "string describing the most impacted group", "rationale": "brief overall rationale" }`;
      schema = {
        type: 'object',
        properties: {
          scores: buildScoresSchema(12),
          highest_burden_group: { type: 'string' },
          rationale: { type: 'string' },
        },
        required: ['scores', 'highest_burden_group', 'rationale'],
        additionalProperties: false,
      };
    } else if (form_type === 'SPI') {
      prompt = `You are a CAS (Cognitive Accessibility Standards) assessor using the official ASM framework.

${systemContext}

Score each of the following 14 SPI (Safeguard Presence Index) items on a scale of 0–2:
- 0 = Absent (no evidence of this safeguard)
- 1 = Partial (some evidence but incomplete)
- 2 = Present (clearly documented and implemented)

Items (indexed 0–13):
${SPI_ITEMS.map((item, i) => `${i}: ${item}`).join('\n')}

Return JSON: { "scores": { "0": <0-2>, ..., "13": <0-2> }, "rationale": "brief overall rationale" }`;
      schema = {
        type: 'object',
        properties: {
          scores: buildScoresSchema(14),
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

    // Normalize scores to numbers
    const normalizedScores = {};
    for (const [k, v] of Object.entries(result.scores || {})) {
      normalizedScores[k] = Number(v);
    }
    result.scores = normalizedScores;

    return Response.json({ success: true, result });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});