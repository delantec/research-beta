/**
 * CAS API Architecture: ON-DEMAND ONLY
 * - Triggered exclusively by assessor user action
 * - Fetches all data in real time within the active assessment session
 * - No background jobs, scheduled polling, or auto-refresh
 * - Supports CAS point-in-time evaluation
 */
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
    // crawler_data may be a file URL (new) or inline JSON (legacy)
    let crawlData = null;
    if (assessment.crawler_data) {
      const val = assessment.crawler_data.trim();
      if (val.startsWith('http')) {
        const crawlRes = await fetch(val);
        crawlData = await crawlRes.json();
      } else {
        crawlData = JSON.parse(val);
      }
    }
    const signals = assessment.detected_signals ? JSON.parse(assessment.detected_signals) : null;

    const siaRecords = await base44.entities.SIARecord.filter({ assessment_id });
    const sia = siaRecords[0] || null;
    const siaHpa = sia?.hpa_entries ? JSON.parse(sia.hpa_entries) : [];
    const siaTre = sia?.tre_fixes ? JSON.parse(sia.tre_fixes) : [];
    const siaAio = sia?.aio_findings ? JSON.parse(sia.aio_findings) : null;
    const siaDdio = sia?.ddio_flags ? JSON.parse(sia.ddio_flags) : [];
    const siaRsio = sia?.rsio_flags ? JSON.parse(sia.rsio_flags) : [];

    const siaContext = sia ? `
SIA Status: ${sia.mode === 'A_include' ? 'Conducted (Mode A)' : 'Exempted (Mode B)'}
AIO Triggers: ${(siaAio?.triggers || []).length}
DDIO Flags: ${siaDdio.length}
RSIO Flags: ${siaRsio.length}
HPA Harm Entries: ${siaHpa.length}
TRE Fixes Required: ${siaTre.length}
` : 'SIA: Not yet conducted.';

    const reportData = await base44.integrations.Core.InvokeLLM({
      prompt: `You are a CAS (Cognitive Accessibility Standards) preliminary assessment generator.

Generate a structured preliminary assessment document for:
- Organization: ${assessment.organization_name}
- System: ${assessment.system_product_name}
- URL: ${assessment.primary_url}
- Assessment Type: ${assessment.assessment_type}
- Pages Scanned: ${crawlData?.pages_crawled ?? 'N/A'}
- Has robots.txt: ${crawlData?.has_robots_txt ?? 'N/A'}
- Has sitemap.xml: ${crawlData?.has_sitemap ?? 'N/A'}
- Crawled Pages Sample: ${crawlData?.pages ? JSON.stringify(crawlData.pages.slice(0, 20)) : 'N/A'}
- Scope: ${assessment.scope_description}

Detected Signals:
${signals ? JSON.stringify(signals, null, 2) : 'No automated signals available yet.'}

${siaContext}

Generate a professional CAS Preliminary Website Assessment document. 
IMPORTANT: Every signal must be labeled "Automated Signal, Human Review Required".
The report must include a disclaimer that this does not constitute CAS certification.
All outputs are informational only, no scores, no grades.
Do not use hyphens or em-dashes in any written text, use commas instead.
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
     const reportWithSource = { 
       ...reportData, 
       generated_at: new Date().toISOString(),
       source: assessment.api_platform === 'TikTok' ? 'api' : 'crawler'
     };
     await base44.entities.Assessment.update(assessment_id, {
       preliminary_report: JSON.stringify(reportWithSource),
     });

    return Response.json({ report: reportData });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});