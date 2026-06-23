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

    // Fetch ASM diagnostic scores linked directly to this assessment (from the ASM Scoring tab)
    // Use the most recent saved score per platform so the report reflects what the ASM Scoring tab shows.
    let asmScores = [];
    try {
      const allAsm = await base44.entities.ASMScore.filter({ assessment_id }, '-created_date', 100);
      const latestByPlatform = {};
      for (const a of allAsm) {
        const key = a.snapshot_label || a.platform;
        if (!latestByPlatform[key]) latestByPlatform[key] = a; // first = most recent (sorted desc)
      }
      asmScores = Object.values(latestByPlatform);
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
`).join('\n') : (asmScores.length > 0 ? asmScores.map((a) => `
ASM Diagnostic Score (${a.snapshot_label || a.platform}):
- Platform: ${a.platform}
- ASM Score: ${a.asm_score ?? 'N/A'} / 100 (higher = better attention regulation)
- Attention Pressure Index: ${a.attention_pressure_index ?? 'N/A'}
- Safeguard Activation Frequency: ${a.safeguard_activation_frequency ?? 'N/A'} / 10
- Attention Load Volatility: ${a.attention_load_volatility ?? 'N/A'} / 10
- Recovery Score: ${a.recovery_score ?? 'N/A'} / 10
`).join('\n') : 'ASM Scorer: No linked ASM runs found for this assessment target.');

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

    // Scores section — note explicit direction guidance so narrative LLM doesn't invert meaning
    const scoresSection = `
CAS Scoring (0–100 scale; CAREFULLY note the DIRECTION of each metric — do not invert these in any narrative):
- AEA (Attention Equity Assessment): ${aeaScore?.total ?? 'Not scored'} — HIGHER = BETTER (more attention equity present in the design). ≤40 = High Inequity, 41–70 = Moderate Equity, >70 = Acceptable Equity. (Assessor: ${aeaScore?.assessor_email || 'N/A'}, Date: ${aeaScore?.saved_at ? new Date(aeaScore.saved_at).toLocaleDateString() : 'N/A'})
- AIS (Attention Inequity Score): ${aisScore?.total ?? 'Not scored'} — HIGHER = WORSE (more inequity). ≤40 = Low Inequity (good), 41–70 = Moderate, >70 = Significant Inequity. (Assessor: ${aisScore?.assessor_email || 'N/A'}, Date: ${aisScore?.saved_at ? new Date(aisScore.saved_at).toLocaleDateString() : 'N/A'})
- SPI (Safeguard Pressure Index): ${spiScore?.total ?? 'Not scored'} — HIGHER = WORSE (more coercive pressure / engagement extraction). ≤40 = Low Pressure (good — protective design / no coercive patterns detected), 41–70 = Moderate, >70 = High Coercive Pressure. A score of 0 means NO coercive pressure was detected — this is the BEST possible outcome for SPI, NOT a lack of safeguards. (Assessor: ${spiScore?.assessor_email || 'N/A'}, Date: ${spiScore?.saved_at ? new Date(spiScore.saved_at).toLocaleDateString() : 'N/A'})
`;

    const isCertified = assessment.status === 'certified';
    const validFrom = assessment.certification_issued_at ? new Date(assessment.certification_issued_at).toLocaleDateString() : 'N/A';
    const validUntil = assessment.certification_issued_at
      ? new Date(new Date(assessment.certification_issued_at).setFullYear(new Date(assessment.certification_issued_at).getFullYear() + 2)).toLocaleDateString()
      : 'N/A';

    const context = `
Organization: ${assessment.organization_name}
System: ${assessment.system_product_name} (${assessment.system_type})
URL: ${assessment.primary_url}
Assessment Type: ${assessment.assessment_type}
Status: ${assessment.status} | Authority Decision: ${assessment.authority_decision}
Certified: ${isCertified} | Certification Date: ${validFrom} | Valid Until: ${validUntil}
Assessor: ${assessment.assessor_email || 'N/A'} | Liaison: ${assessment.liaison_name} (${assessment.liaison_email})
Scope: ${assessment.scope_description}
Included: ${assessment.included_components}
Excluded: ${assessment.excluded_components}
Authority Notes: ${assessment.authority_notes || 'None'}

${scoresSection}
${siaSection}
${asmSection}
${prelimSection}`;

    // Generate all three documents in parallel
    const [complianceRaw, certRaw, roadmapRaw] = await Promise.all([
      base44.integrations.Core.InvokeLLM({
        model: 'gpt_5_4',
        prompt: `You are a CAS (Cognitive Accessibility Standards) compliance expert. Generate a detailed CAS Compliance Report for the following assessment. Be specific, reference actual scores and findings. Do NOT use placeholders.

${context}

Generate a comprehensive CAS Compliance Report with:
- summary: 3-4 paragraph executive summary referencing the actual scores, preliminary findings, and SIA results
- scope_limits: what was and wasn't assessed
- findings: detailed findings per domain (AEA score=${aeaScore?.total ?? 'N/A'}, AIS score=${aisScore?.total ?? 'N/A'}, SPI score=${spiScore?.total ?? 'N/A'})
- scores_summary: concise narrative of the AEA/AIS/SPI scores and what they mean
- sia_section: narrative summarizing the SIA findings (AIO, DDIO, RSIO flags and TRE fixes)
- asm_section: narrative of ASM Scorer results if available
- preliminary_findings: key takeaways from the preliminary crawl/signal scan
- ethics_disclaimer: standard CAS ethics disclaimer
- validity: validity period statement

CRITICAL WRITING RULE: Do not use hyphens or em-dashes anywhere in your written text. Use commas instead of hyphens to separate clauses or list items.`,
        response_json_schema: {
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
      }),
      base44.integrations.Core.InvokeLLM({
        model: 'gpt_5_4',
        prompt: `You are a CAS (Cognitive Accessibility Standards) certification authority. Generate a formal CAS Certification Statement for the following assessment.

${context}

${isCertified ? 'This assessment IS certified. Write a formal certification declaration.' : 'This assessment is NOT yet certified. Note that certification has not yet been issued.'}

Generate a CAS Certification Statement with:
- title: formal document title
- body: full formal certification statement (2-3 paragraphs), referencing organization, system, scores, and validity period
- scope_limits: what the certification covers
- ethics_disclaimer: standard ethics disclaimer
- valid_from: "${validFrom}"
- valid_until: "${validUntil}"

CRITICAL WRITING RULE: Do not use hyphens or em-dashes anywhere in your written text. Use commas instead of hyphens to separate clauses or list items.`,
        response_json_schema: {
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
      }),
      base44.integrations.Core.InvokeLLM({
        model: 'gpt_5_4',
        prompt: `You are a CAS (Cognitive Accessibility Standards) improvement advisor. Generate a detailed, actionable CAS Improvement Roadmap for the following assessment. Each recommendation must be specific to this organization and reference actual findings.

${context}

Generate a CAS Improvement Roadmap with at least 3-5 specific recommendations per domain:
- overview: 1-2 paragraph overview of the improvement priorities
- aea_recommendations: array of specific actionable items for AEA (Attention Exposure Assessment, score=${aeaScore?.total ?? 'N/A'})
- ais_recommendations: array of specific actionable items for AIS (Attention Inequity Score, score=${aisScore?.total ?? 'N/A'})
- spi_recommendations: array of specific actionable items for SPI (Safeguard & Protection Index, score=${spiScore?.total ?? 'N/A'})
- sia_recommendations: array of specific items based on SIA flags (AIO, DDIO, RSIO findings)
- asm_recommendations: array of items for ASM Scorer improvements
- ethics_disclaimer: standard ethics disclaimer
- validity: validity statement

CRITICAL WRITING RULE: Do not use hyphens or em-dashes anywhere in your written text. Use commas instead of hyphens to separate clauses or list items.`,
        response_json_schema: {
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
      }),
    ]);

    const rawDocs = {
      compliance_report: complianceRaw,
      certification_statement: certRaw,
      improvement_roadmap: roadmapRaw,
    };

    const docs = {
      compliance_report: rawDocs.compliance_report || {},
      certification_statement: rawDocs.certification_statement || {},
      improvement_roadmap: rawDocs.improvement_roadmap || {},
    };

    // Build raw data snapshot
    const rawSnapshot = {
      preliminary_report: prelim,
      scores: {
        aea: aeaScore ? { total: aeaScore.total, assessor_email: aeaScore.assessor_email, saved_at: aeaScore.saved_at, indicators: (() => { try { return aeaScore.scores ? JSON.parse(aeaScore.scores) : null; } catch (_) { return null; } })() } : null,
        ais: aisScore ? { total: aisScore.total, assessor_email: aisScore.assessor_email, saved_at: aisScore.saved_at, highest_burden_group: aisScore.highest_burden_group, indicators: (() => { try { return aisScore.scores ? JSON.parse(aisScore.scores) : null; } catch (_) { return null; } })() } : null,
        spi: spiScore ? { total: spiScore.total, assessor_email: spiScore.assessor_email, saved_at: spiScore.saved_at, indicators: (() => { try { return spiScore.scores ? JSON.parse(spiScore.scores) : null; } catch (_) { return null; } })() } : null,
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
      asm_scores: asmScores.map((a) => ({
        platform: a.platform,
        snapshot_label: a.snapshot_label,
        asm_score: a.asm_score,
        attention_pressure_index: a.attention_pressure_index,
        safeguard_activation_frequency: a.safeguard_activation_frequency,
        attention_load_volatility: a.attention_load_volatility,
        recovery_score: a.recovery_score,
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

    // Upload via base44 UploadFile integration
    const fileObj = new File([fullJson], `output_docs_${assessment_id}_${Date.now()}.json`, { type: 'application/json' });
    const uploadResult = await base44.integrations.Core.UploadFile({ file: fileObj });
    const docsUrl = uploadResult?.file_url || uploadResult?.url || null;

    if (!docsUrl) {
      return Response.json({ error: 'Failed to upload output documents file.' }, { status: 500 });
    }

    // Store just the URL in the DB field
    await base44.entities.Assessment.update(assessment_id, {
      output_documents: JSON.stringify({
        generated_at: new Date().toISOString(),
        _docs_url: docsUrl,
      }),
    });

    return Response.json({ documents: docs, _raw: rawSnapshot });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});