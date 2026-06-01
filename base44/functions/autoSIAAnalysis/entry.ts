import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// Permanent file URLs for the CAS/ASM framework reference documents
// These never change and serve as the authoritative scoring/algorithm reference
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

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { assessment_id } = await req.json();
    if (!assessment_id) {
      return Response.json({ error: 'assessment_id required' }, { status: 400 });
    }

    // Fetch the assessment
    const assessment = await base44.entities.Assessment.get(assessment_id);
    if (!assessment) {
      return Response.json({ error: 'Assessment not found' }, { status: 404 });
    }

    // Gather context: scores, signals, preliminary report
    const allScores = await base44.entities.Score.filter({ assessment_id });
    const aeaScore = allScores.find(s => s.form_type === 'AEA');
    const aisScore = allScores.find(s => s.form_type === 'AIS');
    const spiScore = allScores.find(s => s.form_type === 'SPI');

    const aeaTotal = aeaScore?.total || 0;
    const aisTotal = aisScore?.total || 0;
    const spiTotal = spiScore?.total || 0;

    let crawlerSummary = '';
    if (assessment.crawler_data) {
      try {
        const cd = typeof assessment.crawler_data === 'string' ? JSON.parse(assessment.crawler_data) : assessment.crawler_data;
        const url = cd?.url || cd?.startUrl || assessment.primary_url;
        const pageCount = cd?.pages?.length || 0;
        const sampleTexts = (cd?.pages || []).slice(0, 5).map(p => p.text || p.title || '').join(' ').substring(0, 800);
        crawlerSummary = `Crawled URL: ${url}. Pages scanned: ${pageCount}. Sample content: ${sampleTexts}`;
      } catch {}
    }

    let detectedSignals = '';
    if (assessment.detected_signals) {
      try {
        const ds = typeof assessment.detected_signals === 'string' ? JSON.parse(assessment.detected_signals) : assessment.detected_signals;
        detectedSignals = JSON.stringify(ds).substring(0, 600);
      } catch {}
    }

    const systemContext = `
SYSTEM BEING ASSESSED:
- Organization: ${assessment.organization_name}
- System/Product: ${assessment.system_product_name}
- System Type: ${assessment.system_type}
- Primary URL: ${assessment.primary_url}
- Assessment Type: ${assessment.assessment_type}
- Scope: ${assessment.scope_description}
- Included: ${assessment.included_components}
- Excluded: ${assessment.excluded_components}

CAS SCORES (0–100 scale; pay close attention to the DIRECTION of each metric):
- AEA (Attention Equity Assessment): ${aeaTotal}/100 — HIGHER = BETTER (more attention equity present). ≤40 = High Inequity, 41–70 = Moderate, >70 = Acceptable.
- AIS (Attention Inequity Score): ${aisTotal}/100 — HIGHER = WORSE (more inequity). ≤40 = Low Inequity, 41–70 = Moderate, >70 = Significant Inequity.
- SPI (Safeguard Pressure Index): ${spiTotal}/100 — HIGHER = WORSE (more coercive pressure / engagement extraction). ≤40 = Low Pressure (good — protective design present), 41–70 = Moderate, >70 = High Coercive Pressure.

CRAWLER DATA SUMMARY:
${crawlerSummary}

DETECTED SIGNALS:
${detectedSignals}
    `.trim();

    const prompt = `
You are a CAS SIA (Sociological Impact Assessment) analyst. You have been given the complete ASM/CAS/SIA framework documents as reference files. Use ONLY the rules, triggers, flags, and scoring logic defined in those documents — never improvise rules.

${systemContext}

Your task: Perform a complete SIA analysis on this system using the exact framework from the documents.

STEP 1: Determine SIA mode.
- Based on the system type and scores, determine if Mode A (Include SIA) or Mode B (Exempt SIA) is appropriate.
- Mode B requires a valid AER-E1, AER-E2, or AER-E3 exemption. Most public/civic systems = Mode A.

STEP 2: AIO Analysis.
- Evaluate each AIO trigger (AIO-A1, AIO-A2, AIO-O1, AIO-O2, AIO-Y1) against this system's design.
- For each TRIGGERED finding, produce the full HPA (design_feature, structural_vulnerability, likely_harm_outcome).

STEP 3: DDIO Analysis.
- Evaluate all 9 DDIO flags (DD-1A, DD-1B, DD-1C, DD-2A, DD-2B, DD-2C, DD-3A, DD-3B, DD-3C).
- For each TRIGGERED flag, produce the full HPA.

STEP 4: RSIO Analysis.
- Evaluate all 4 RSIO flags (RSIO-R1, RSIO-R2, RSIO-R3, RSIO-R4).
- Two or more flags triggered = RSIO Active.
- For each TRIGGERED flag, produce the full HPA.

STEP 5: TRE Fixes.
- For EVERY triggered harm, generate all three fix levels (L1, L2, L3) as institutional fixes (never user-level fixes).

STEP 6: SIA Severity.
- Low: AEA ≤ AIS and SPI ≥ 60
- Moderate: AEA > AIS by ≥15 points
- High: AEA > AIS by ≥30 AND SPI ≤ 40

Return ONLY valid JSON matching this exact schema (no extra text):
{
  "mode": "A_include" | "B_exempt",
  "severity": "low" | "moderate" | "high",
  "aer_entries": [
    {
      "scope": "Entire SIA" | "AIO only" | "DDIO only" | "RSIO only",
      "category": "E1" | "E2" | "E3",
      "justification": "string",
      "evidence_reference": "string"
    }
  ],
  "aio_findings": {
    "triggers": [
      {
        "trigger_id": "AIO-A1" | "AIO-A2" | "AIO-O1" | "AIO-O2" | "AIO-Y1",
        "triggered": true,
        "rationale": "string — why this trigger applies to this specific system",
        "hpa": {
          "design_feature": "string",
          "structural_vulnerability": "string",
          "likely_harm_outcome": "string"
        }
      }
    ]
  },
  "ddio_flags": [
    {
      "flag_id": "DD-1A" | "DD-1B" | "DD-1C" | "DD-2A" | "DD-2B" | "DD-2C" | "DD-3A" | "DD-3B" | "DD-3C",
      "triggered": true,
      "rationale": "string",
      "hpa": {
        "design_feature": "string",
        "structural_vulnerability": "string",
        "likely_harm_outcome": "string"
      }
    }
  ],
  "rsio_flags": [
    {
      "flag_id": "RSIO-R1" | "RSIO-R2" | "RSIO-R3" | "RSIO-R4",
      "triggered": true,
      "rationale": "string",
      "hpa": {
        "design_feature": "string",
        "structural_vulnerability": "string",
        "likely_harm_outcome": "string"
      }
    }
  ],
  "tre_fixes": [
    {
      "hpa_ref": "string — e.g. DD-1A or AIO-O1",
      "harm_summary": "string",
      "l1_design_fix": "string",
      "l2_structural_fix": "string",
      "l3_governance_fix": "string"
    }
  ],
  "summary": "string — 2-3 sentence overall SIA summary"
}
Only include entries where triggered=true in the arrays. Return empty arrays if none triggered.
    `.trim();

    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
      file_urls: CAS_FRAMEWORK_DOCS,
      model: 'gpt_5_4',
    });

    // Parse JSON from LLM response (it may return a string or an object)
    let analysis = result;
    if (typeof result === 'string') {
      const cleaned = result.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
      try {
        analysis = JSON.parse(cleaned);
      } catch {
        // Try to extract JSON object from the string
        const match = cleaned.match(/\{[\s\S]*\}/);
        if (match) {
          analysis = JSON.parse(match[0]);
        } else {
          return Response.json({ error: 'LLM did not return valid JSON', raw: result }, { status: 500 });
        }
      }
    }

    return Response.json({ success: true, analysis });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});