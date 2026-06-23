import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { assessment_id } = await req.json();
    if (!assessment_id) {
      return Response.json({ error: 'assessment_id required' }, { status: 400 });
    }

    // Fetch assessment details
    const assessment = await base44.asServiceRole.entities.Assessment.get(assessment_id);
    if (!assessment) return Response.json({ error: 'Assessment not found' }, { status: 404 });

    // Fetch existing scores for context
    const scores = await base44.asServiceRole.entities.Score.filter({ assessment_id });
    const aeaScore = scores.find(s => s.form_type === 'AEA');
    const aisScore = scores.find(s => s.form_type === 'AIS');
    const spiScore = scores.find(s => s.form_type === 'SPI');

    // Build context for AI
    const systemContext = `
Organization: ${assessment.organization_name}
System/Product: ${assessment.system_product_name}
System Type: ${assessment.system_type}
Primary URL: ${assessment.primary_url || 'N/A'}
Scope: ${assessment.scope_description || 'N/A'}
AEA Score: ${aeaScore?.total ?? 'Not scored'}
AIS Score: ${aisScore?.total ?? 'Not scored'}
SPI Score: ${spiScore?.total ?? 'Not scored'}
Crawler Data: ${assessment.crawler_data ? assessment.crawler_data.substring(0, 800) : 'None'}
Detected Signals: ${assessment.detected_signals || 'None'}
`;

    const prompt = `You are a Sociological Impact Assessment (SIA) expert applying the C.A.S. framework.

Analyze the following digital platform and produce a complete SIA in JSON format.

Platform Context:
${systemContext}

Return a JSON object with this exact structure:
{
  "mode": "A_include",
  "severity": "moderate",
  "summary": "Brief 2-3 sentence summary of sociological risks found.",
  "aio_findings": {
    "primary_cohort": "adolescents",
    "triggers": [
      {
        "id": "AIO-A1",
        "trigger_id": "AIO-A1",
        "label": "Adolescent Attention Exploitation",
        "hpa": {
          "design_feature": "Specific design feature observed",
          "structural_vulnerability": "Structural vulnerability explanation",
          "likely_harm_outcome": "Likely harm to this cohort"
        }
      }
    ]
  },
  "ddio_flags": [
    {
      "id": "DD-1A",
      "flag_id": "DD-1A",
      "label": "Interface Accessibility Barrier",
      "hpa": {
        "design_feature": "Specific design feature",
        "structural_vulnerability": "Structural vulnerability",
        "likely_harm_outcome": "Harm outcome"
      }
    }
  ],
  "rsio_flags": [
    {
      "id": "RSIO-R2",
      "flag_id": "RSIO-R2",
      "label": "Algorithmic Bias Risk",
      "hpa": {
        "design_feature": "Specific design feature",
        "structural_vulnerability": "Structural vulnerability",
        "likely_harm_outcome": "Harm outcome"
      }
    }
  ],
  "tre_fixes": [
    {
      "hpa_ref": "AIO-A1",
      "finding_id": "hpa-aio-AIO-A1",
      "harm_summary": "Brief harm description",
      "l1": "L1 Design fix: specific UI/UX change required",
      "l2": "L2 Structural fix: policy or structural change required",
      "l3": "L3 Governance fix: institutional or regulatory action required"
    }
  ],
  "aer_entries": []
}

AIO trigger IDs to use (pick only the most relevant 2-3): AIO-A1 (adolescent attention exploitation), AIO-A2 (child vulnerability), AIO-O1 (older adult digital literacy barrier), AIO-O2 (older adult manipulation risk), AIO-Y1 (youth behavioral conditioning).

DDIO flag IDs to use (pick 2-3 most relevant): DD-1A (interface accessibility), DD-1B (algorithmic exclusion), DD-1C (content barrier), DD-2A (cognitive overload), DD-2B (decision architecture), DD-2C (social pressure barrier), DD-3A (economic exclusion), DD-3B (participation barrier), DD-3C (cascading exclusion).

RSIO flag IDs to use (pick 1-2 most relevant): RSIO-R1 (data representation bias), RSIO-R2 (algorithmic amplification bias), RSIO-R3 (content moderation disparity), RSIO-R4 (structural participation inequality).

Be specific and grounded in the platform's actual characteristics. Only flag what is genuinely relevant. Return ONLY valid JSON, no other text.`;

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: "object",
        properties: {
          mode: { type: "string" },
          severity: { type: "string" },
          summary: { type: "string" },
          aio_findings: {
            type: "object",
            properties: {
              primary_cohort: { type: "string" },
              triggers: { type: "array", items: { type: "object" } }
            }
          },
          ddio_flags: { type: "array", items: { type: "object" } },
          rsio_flags: { type: "array", items: { type: "object" } },
          tre_fixes: { type: "array", items: { type: "object" } },
          aer_entries: { type: "array", items: { type: "object" } }
        }
      }
    });

    if (!result) {
      return Response.json({ error: 'No analysis returned from AI' }, { status: 500 });
    }

    // Save the SIA record
    const existing = await base44.asServiceRole.entities.SIARecord.filter({ assessment_id });
    const record = existing[0];

    const payload = {
      assessment_id,
      assessor_email: user.email,
      mode: result.mode || 'A_include',
      aio_findings: JSON.stringify(result.aio_findings || { primary_cohort: '', triggers: [] }),
      ddio_flags: JSON.stringify(result.ddio_flags || []),
      rsio_flags: JSON.stringify(result.rsio_flags || []),
      tre_fixes: JSON.stringify(result.tre_fixes || []),
      aer_entries: JSON.stringify(result.aer_entries || []),
      hpa_entries: '[]',
      status: 'in_progress',
    };

    if (record) {
      await base44.asServiceRole.entities.SIARecord.update(record.id, payload);
    } else {
      await base44.asServiceRole.entities.SIARecord.create(payload);
    }

    return Response.json({
      success: true,
      analysis: {
        ...result,
        mode: result.mode || 'A_include',
        aio_findings: result.aio_findings || { primary_cohort: '', triggers: [] },
        ddio_flags: result.ddio_flags || [],
        rsio_flags: result.rsio_flags || [],
        tre_fixes: result.tre_fixes || [],
        aer_entries: result.aer_entries || [],
        summary: result.summary || '',
        severity: result.severity || 'moderate',
      }
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});