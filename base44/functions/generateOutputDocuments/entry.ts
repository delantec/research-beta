/**
 * CAS API Architecture: ON-DEMAND ONLY
 * - Triggered exclusively by assessor/authority user action
 * - All scoring data fetched in real time within the active assessment session
 * - No background jobs, scheduled polling, or persistent raw API responses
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

    // Resolve crawler_data — may be a file URL (new) or inline JSON (legacy)
    let crawlData = null;
    if (assessment.crawler_data) {
      const val = assessment.crawler_data.trim();
      if (val.startsWith('http')) {
        try {
          const crawlRes = await fetch(val);
          crawlData = await crawlRes.json();
        } catch (_) { /* skip */ }
      } else {
        try { crawlData = JSON.parse(val); } catch (_) { /* skip */ }
      }
    }

    const scores = await base44.entities.Score.filter({ assessment_id });
    const aeaScore = scores.find((s) => s.form_type === 'AEA');
    const aisScore = scores.find((s) => s.form_type === 'AIS');
    const spiScore = scores.find((s) => s.form_type === 'SPI');

    const siaRecords = await base44.entities.SIARecord.filter({ assessment_id });
    const sia = siaRecords[0] || null;
    const siaMode = sia?.mode || null;
    const siaAer = sia?.aer_entries ? JSON.parse(sia.aer_entries) : [];
    const siaAio = sia?.aio_findings ? JSON.parse(sia.aio_findings) : null;
    const siaDdio = sia?.ddio_flags ? JSON.parse(sia.ddio_flags) : [];
    const siaRsio = sia?.rsio_flags ? JSON.parse(sia.rsio_flags) : [];
    const siaHpa = sia?.hpa_entries ? JSON.parse(sia.hpa_entries) : [];
    const siaTre = sia?.tre_fixes ? JSON.parse(sia.tre_fixes) : [];
    const aioTriggers = siaAio?.triggers || [];

    // Fetch ASM Scorer runs linked to this assessment's organization/URL
    let asmRuns = [];
    try {
      const allRuns = await base44.entities.ASMRun.list('-started_at', 50);
      // Match runs by target_identifier containing organization name or primary URL
      const orgName = (assessment.organization_name || '').toLowerCase();
      const sysName = (assessment.system_product_name || '').toLowerCase();
      const url = (assessment.primary_url || '').toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
      asmRuns = allRuns.filter((r) => {
        const target = (r.target_identifier || '').toLowerCase();
        return target.includes(orgName) || target.includes(sysName) || (url && target.includes(url));
      });
    } catch (_) { /* skip */ }

    // Preliminary report
    let prelim = null;
    try { prelim = assessment.preliminary_report ? JSON.parse(assessment.preliminary_report) : null; } catch (_) { /* skip */ }

    // Detected signals
    let detectedSignals = null;
    try { detectedSignals = assessment.detected_signals ? JSON.parse(assessment.detected_signals) : null; } catch (_) { /* skip */ }

    // Compose detailed SIA section text
    const siaSection = sia ? `
Sociological Impact Assessment (SIA):
- Mode: ${siaMode === 'A_include' ? 'Mode A — Included' : 'Mode B — Exempted'}
- Status: ${sia.status}
- Completed At: ${sia.completed_at || 'In Progress'}
- AER Exemption Records: ${siaAer.length} entries
- AIO Triggers (Age Impact Cohort): ${aioTriggers.length} triggered
  ${aioTriggers.length > 0 ? `Primary Cohort: ${siaAio?.primary_cohort || 'N/A'}` : ''}
  ${aioTriggers.map((t) => `  • [${t.id}] ${t.label}: Design=${t.hpa?.design_feature || 'N/A'}, Harm=${t.hpa?.likely_harm_outcome || 'N/A'}`).join('\n')}
- DDIO Flags (Digital Divide): ${siaDdio.length} flagged
  ${siaDdio.map((f) => `  • [${f.id}] ${f.label}: Design=${f.hpa?.design_feature || 'N/A'}, Harm=${f.hpa?.likely_harm_outcome || 'N/A'}`).join('\n')}
- RSIO Flags (Racialized Structural Risk): ${siaRsio.length} flagged
  ${siaRsio.map((f) => `  • [${f.id}] ${f.label}: Design=${f.hpa?.design_feature || 'N/A'}, Harm=${f.hpa?.likely_harm_outcome || 'N/A'}`).join('\n')}
- HPA Harm Ledger entries: ${siaHpa.length}
  ${siaHpa.map((h) => `  [${h.id}] ${h.label} — Design: ${h.design_feature} | Vulnerability: ${h.structural_vulnerability} | Harm: ${h.likely_harm_outcome}`).join('\n') || '  None'}
- TRE Remediation fixes: ${siaTre.length} findings
  ${siaTre.map((f) => `  [${f.finding_id}] L1: ${f.l1 || 'N/A'} | L2: ${f.l2 || 'N/A'} | L3: ${f.l3 || 'N/A'}`).join('\n') || '  None'}

Note: SIA findings are appended to the CAS report but do NOT affect certification tier.
` : 'Sociological Impact Assessment (SIA): Not yet conducted.';

    // ASM Scorer section text
    const asmSection = asmRuns.length > 0 ? asmRuns.map((r) => `
ASM Scorer Run: ${r.run_identifier}
- Target: ${r.target_identifier}
- Category: ${r.target_category} | Type: ${r.target_type}
- Scope: ${r.analysis_scope}
- Status: ${r.status}
- Final ASM Score: ${r.final_asm_score ?? 'N/A'} / 100
- Determination: ${r.asm_determination || 'N/A'}
- Report Status: ${r.report_status}
- Started: ${r.started_at || 'N/A'} | Terminated: ${r.terminated_at || 'N/A'}
${r.scorer_annotations ? `- Scorer Annotations: ${r.scorer_annotations}` : ''}
`).join('\n') : 'ASM Scorer: No linked ASM runs found for this assessment target.';

    // Preliminary report section text
    const prelimSection = prelim ? `
CAS Preliminary Assessment Report (Generated: ${prelim.generated_at}):
- Pages Scanned: ${prelim.pages_scanned || 'N/A'}
- Executive Summary: ${prelim.executive_summary || 'N/A'}
- AEA Signals (${(prelim.attention_exposure_signals || []).length}): ${(prelim.attention_exposure_signals || []).map((s) => s.signal).join(', ') || 'None'}
- AIS Signals (${(prelim.attention_equity_signals || []).length}): ${(prelim.attention_equity_signals || []).map((s) => s.signal).join(', ') || 'None'}
- SPI Signals (${(prelim.safeguard_signals || []).length}): ${(prelim.safeguard_signals || []).map((s) => s.signal).join(', ') || 'None'}
- Next Steps: ${prelim.next_steps || 'N/A'}
` : 'Preliminary Report: Not yet generated.';

    // Scores section
    const scoresSection = `
CAS Scoring:
- AEA (Attention Exposure Assessment): ${aeaScore?.total ?? 'Not scored'} (Assessor: ${aeaScore?.assessor_email || 'N/A'}, Date: ${aeaScore?.saved_at ? new Date(aeaScore.saved_at).toLocaleDateString() : 'N/A'})
- AIS (Attention Inequity Score): ${aisScore?.total ?? 'Not scored'} (Assessor: ${aisScore?.assessor_email || 'N/A'}, Date: ${aisScore?.saved_at ? new Date(aisScore.saved_at).toLocaleDateString() : 'N/A'})
- SPI (Safeguard & Protection Index): ${spiScore?.total ?? 'Not scored'} (Assessor: ${spiScore?.assessor_email || 'N/A'}, Date: ${spiScore?.saved_at ? new Date(spiScore.saved_at).toLocaleDateString() : 'N/A'})
`;

    const isCertified = assessment.status === 'certified';
    const validFrom = assessment.certification_issued_at ? new Date(assessment.certification_issued_at).toLocaleDateString() : 'N/A';
    const validUntil = assessment.certification_issued_at
      ? new Date(new Date(assessment.certification_issued_at).setFullYear(new Date(assessment.certification_issued_at).getFullYear() + 2)).toLocaleDateString()
      : 'N/A';

    const rawDocs = await base44.integrations.Core.InvokeLLM({
      prompt: `You are a CAS (Cognitive Accessibility Standards) document generator. Generate comprehensive, professional documents that include ALL assessment data provided.

Assessment Details:
- Organization: ${assessment.organization_name}
- System: ${assessment.system_product_name}
- URL: ${assessment.primary_url}
- Assessment Type: ${assessment.assessment_type}
- System Type: ${assessment.system_type}
- Status: ${assessment.status}
- Authority Decision: ${assessment.authority_decision}
- Certified: ${isCertified}
- Certification Date: ${validFrom}
- Validity Period: ${validFrom} to ${validUntil}
- Assessor: ${assessment.assessor_email || 'N/A'}
- Liaison: ${assessment.liaison_name} (${assessment.liaison_email})
- Scope: ${assessment.scope_description}
- Included: ${assessment.included_components}
- Excluded: ${assessment.excluded_components}
- Authority Notes: ${assessment.authority_notes || 'None'}

${prelimSection}

${scoresSection}

${siaSection}

${asmSection}

Generate three comprehensive documents. Each document must incorporate ALL of the above data:

1. CAS Compliance Report — include:
   - Executive summary referencing preliminary findings, scores, and SIA results
   - Detailed findings per domain (AEA, AIS, SPI) with actual scores
   - Full SIA section summarizing AIO, DDIO, RSIO findings and TRE fixes
   - ASM Scorer results if available
   - Preliminary report key findings
   - Scope limits, ethics disclaimer, validity

2. CAS Certification Statement — formal declaration (only if certified=true, otherwise note not yet issued). Include score summary and SIA status.

3. CAS Improvement Roadmap — actionable recommendations organized by domain (AEA, AIS, SPI, SIA). Reference actual findings from scores, signals, and SIA flags.

Be specific to this organization and system. Reference actual data points, not generic placeholders.`,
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
              preliminary_findings: { type: 'string' },
              scores_summary: { type: 'string' },
              sia_section: { type: 'string' },
              asm_section: { type: 'string' },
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
              sia_recommendations: { type: 'array', items: { type: 'string' } },
              asm_recommendations: { type: 'array', items: { type: 'string' } },
              ethics_disclaimer: { type: 'string' },
              validity: { type: 'string' },
            },
          },
        },
      },
    });

    // Normalize keys in case LLM returned different casing or aliases
    const docs = {
      compliance_report: rawDocs.compliance_report || rawDocs['CAS Compliance Report'] || {},
      certification_statement: rawDocs.certification_statement || rawDocs['Certification Statement'] || {},
      improvement_roadmap: rawDocs.improvement_roadmap || rawDocs['Improvement Roadmap'] || {},
    };

    // Build raw data snapshot
    const rawSnapshot = {
      preliminary_report: prelim,
      scores: {
        aea: aeaScore ? { total: aeaScore.total, assessor_email: aeaScore.assessor_email, saved_at: aeaScore.saved_at } : null,
        ais: aisScore ? { total: aisScore.total, assessor_email: aisScore.assessor_email, saved_at: aisScore.saved_at, highest_burden_group: aisScore.highest_burden_group } : null,
        spi: spiScore ? { total: spiScore.total, assessor_email: spiScore.assessor_email, saved_at: spiScore.saved_at } : null,
      },
      sia: sia ? {
        mode: sia.mode,
        status: sia.status,
        completed_at: sia.completed_at,
        assessor_email: sia.assessor_email,
        aer_count: siaAer.length,
        aio_triggers: aioTriggers,
        aio_primary_cohort: siaAio?.primary_cohort,
        ddio_flags: siaDdio,
        rsio_flags: siaRsio,
        hpa_entries: siaHpa,
        tre_fixes: siaTre,
      } : null,
      asm_runs: asmRuns.map((r) => ({
        run_identifier: r.run_identifier,
        target_identifier: r.target_identifier,
        target_category: r.target_category,
        target_type: r.target_type,
        status: r.status,
        final_asm_score: r.final_asm_score,
        asm_determination: r.asm_determination,
        report_status: r.report_status,
        started_at: r.started_at,
        terminated_at: r.terminated_at,
        scorer_annotations: r.scorer_annotations,
      })),
      certification: {
        status: assessment.status,
        authority_decision: assessment.authority_decision,
        authority_notes: assessment.authority_notes,
        certification_issued_at: assessment.certification_issued_at,
        license_status: assessment.license_status,
        valid_from: validFrom,
        valid_until: validUntil,
      },
    };

    // Upload the full payload as a JSON file (same pattern as crawler_data)
    const fullPayload = {
      ...docs,
      generated_at: new Date().toISOString(),
      _raw: rawSnapshot,
    };
    const fullJson = JSON.stringify(fullPayload);

    // Upload via multipart form using fetch directly to base44 media API
    const appId = Deno.env.get('BASE44_APP_ID');
    const form = new FormData();
    form.append('file', new Blob([fullJson], { type: 'application/json' }), `output_docs_${assessment_id}.json`);

    const mediaRes = await fetch(
      `https://base44.app/api/apps/${appId}/files/mp/public/${appId}/output_docs_${assessment_id}_${Date.now()}.json`,
      {
        method: 'POST',
        body: form,
      }
    );

    let docsUrl = null;
    if (mediaRes.ok) {
      const mediaJson = await mediaRes.json();
      docsUrl = mediaJson?.file_url || mediaJson?.url;
    }

    if (!docsUrl) {
      // Fallback: store compact version inline
      const compact = {
        compliance_report: {
          title: docs.compliance_report?.title,
          summary: docs.compliance_report?.summary,
          findings: docs.compliance_report?.findings,
          scores_summary: docs.compliance_report?.scores_summary,
          preliminary_findings: docs.compliance_report?.preliminary_findings,
          sia_section: docs.compliance_report?.sia_section,
          asm_section: docs.compliance_report?.asm_section,
          validity: docs.compliance_report?.validity,
        },
        certification_statement: docs.certification_statement,
        improvement_roadmap: docs.improvement_roadmap,
        generated_at: new Date().toISOString(),
      };
      await base44.entities.Assessment.update(assessment_id, {
        output_documents: JSON.stringify(compact),
      });
      return Response.json({ documents: docs });
    }

    // Store just the URL in the DB field
    await base44.entities.Assessment.update(assessment_id, {
      output_documents: JSON.stringify({
        generated_at: new Date().toISOString(),
        _docs_url: docsUrl,
      }),
    });

    return Response.json({ documents: docs });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});