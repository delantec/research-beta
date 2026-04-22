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

    // Use LLM to generate a structured preliminary assessment document
    const crawlData = assessment.crawler_data ? JSON.parse(assessment.crawler_data) : null;
    const signals = assessment.detected_signals ? JSON.parse(assessment.detected_signals) : null;

    const reportData = await base44.integrations.Core.InvokeLLM({
      prompt: `You are a CAS (Cognitive Accessibility Standards) preliminary assessment generator.

Generate a structured preliminary assessment document for:
- Organization: ${assessment.organization_name}
- System: ${assessment.system_product_name}
- URL: ${assessment.primary_url}
- Assessment Type: ${assessment.assessment_type}
- Pages Scanned: ${crawlData?.pages_crawled ?? 'N/A'}
- Scope: ${assessment.scope_description}

Detected Signals:
${signals ? JSON.stringify(signals, null, 2) : 'No automated signals available yet.'}

Generate a professional CAS Preliminary Website Assessment document. 
IMPORTANT: Every signal must be labeled "Automated Signal – Human Review Required".
The report must include a disclaimer that this does not constitute CAS certification.
All outputs are informational only — no scores, no grades.
Be specific about which pages/elements triggered each signal where data is available.`,
      response_json_schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          generated_at: { type: 'string' },
          website_url: { type: 'string' },
          organization: { type: 'string' },
          pages_scanned: { type: 'number' },
          executive_summary: { type: 'string' },
          attention_exposure_signals: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                signal: { type: 'string' },
                description: { type: 'string' },
                asm_domain: { type: 'string' },
                cas_domain: { type: 'string' },
                label: { type: 'string' },
              },
            },
          },
          attention_equity_signals: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                signal: { type: 'string' },
                description: { type: 'string' },
                asm_domain: { type: 'string' },
                cas_domain: { type: 'string' },
                label: { type: 'string' },
              },
            },
          },
          safeguard_signals: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                signal: { type: 'string' },
                description: { type: 'string' },
                asm_domain: { type: 'string' },
                cas_domain: { type: 'string' },
                label: { type: 'string' },
              },
            },
          },
          disclaimer: { type: 'string' },
          next_steps: { type: 'string' },
        },
      },
    });

    // Store the report in the assessment
    await base44.entities.Assessment.update(assessment_id, {
      preliminary_report: JSON.stringify({ ...reportData, generated_at: new Date().toISOString() }),
    });

    return Response.json({ report: reportData });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});