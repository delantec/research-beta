import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { assessment_id } = await req.json();
    if (!assessment_id) return Response.json({ error: 'assessment_id required' }, { status: 400 });

    const assessment = await base44.entities.Assessment.get(assessment_id);
    if (!assessment) return Response.json({ error: 'Assessment not found' }, { status: 404 });

    const scores = await base44.entities.Score.filter({ assessment_id });
    const aeaScore = scores.find((s) => s.form_type === 'AEA');
    const aisScore = scores.find((s) => s.form_type === 'AIS');
    const spiScore = scores.find((s) => s.form_type === 'SPI');

    const isCertified = assessment.status === 'certified';
    const validFrom = assessment.certification_issued_at ? new Date(assessment.certification_issued_at).toLocaleDateString() : 'N/A';
    const validUntil = assessment.certification_issued_at
      ? new Date(new Date(assessment.certification_issued_at).setFullYear(new Date(assessment.certification_issued_at).getFullYear() + 2)).toLocaleDateString()
      : 'N/A';

    const docs = await base44.integrations.Core.InvokeLLM({
      prompt: `You are a CAS (Cognitive Accessibility Standards) document generator.

Assessment Details:
- Organization: ${assessment.organization_name}
- System: ${assessment.system_product_name}
- URL: ${assessment.primary_url}
- Assessment Type: ${assessment.assessment_type}
- Status: ${assessment.status}
- Authority Decision: ${assessment.authority_decision}
- Certified: ${isCertified}
- Certification Date: ${validFrom}
- Validity Period: ${validFrom} to ${validUntil}
- Scope: ${assessment.scope_description}
- Included: ${assessment.included_components}
- Excluded: ${assessment.excluded_components}

Scores:
- AEA Total: ${aeaScore?.total ?? 'Not scored'}
- AIS Total: ${aisScore?.total ?? 'Not scored'}
- SPI Total: ${spiScore?.total ?? 'Not scored'}

Authority Notes: ${assessment.authority_notes || 'None'}

Generate three documents:
1. CAS Compliance Report — detailed findings
2. CAS Certification Statement — formal declaration (only if certified=true, otherwise note it is not yet issued)
3. CAS Improvement Roadmap — actionable recommendations organized by CAS domain

Each document must include scope limits, ethics disclaimer, and validity dates.
Be professional and specific. The Improvement Roadmap must list concrete, prioritized actions per domain (AEA, AIS, SPI).`,
      response_json_schema: {
        type: 'object',
        properties: {
          compliance_report: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              summary: { type: 'string' },
              scope_limits: { type: 'string' },
              findings: { type: 'string' },
              ethics_disclaimer: { type: 'string' },
              validity: { type: 'string' },
            },
          },
          certification_statement: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              body: { type: 'string' },
              scope_limits: { type: 'string' },
              ethics_disclaimer: { type: 'string' },
              valid_from: { type: 'string' },
              valid_until: { type: 'string' },
            },
          },
          improvement_roadmap: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              overview: { type: 'string' },
              aea_recommendations: { type: 'array', items: { type: 'string' } },
              ais_recommendations: { type: 'array', items: { type: 'string' } },
              spi_recommendations: { type: 'array', items: { type: 'string' } },
              ethics_disclaimer: { type: 'string' },
              validity: { type: 'string' },
            },
          },
        },
      },
    });

    // Persist the generated documents
    await base44.entities.Assessment.update(assessment_id, {
      output_documents: JSON.stringify({ ...docs, generated_at: new Date().toISOString() }),
    });

    return Response.json({ documents: docs });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});