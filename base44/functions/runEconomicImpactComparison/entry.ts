import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { title, description, assessment_ids } = await req.json();

    if (!title || !Array.isArray(assessment_ids) || assessment_ids.length < 2) {
      return Response.json(
        { error: 'A title and at least 2 assessment_ids are required.' },
        { status: 400 }
      );
    }

    // Pull each assessment and extract its economic impact report
    const platforms = [];
    for (const id of assessment_ids) {
      const list = await base44.entities.Assessment.filter({ id });
      if (!list || list.length === 0) {
        return Response.json({ error: `Assessment ${id} not found` }, { status: 404 });
      }
      const a = list[0];
      let report = null;
      try {
        report = a.economic_impact_report ? JSON.parse(a.economic_impact_report) : null;
      } catch (_) {}
      if (!report?.analysis || !report?.impact_snapshot) {
        return Response.json(
          { error: `Assessment ${a.organization_name || id} has no economic impact analysis yet.` },
          { status: 400 }
        );
      }
      platforms.push({
        assessment_id: a.id,
        organization_name: a.organization_name,
        system_product_name: a.system_product_name,
        system_type: a.system_type,
        scores: report.scores || {},
        impact_snapshot: report.impact_snapshot || {},
        inputs: report.inputs || {},
        analysis_summary: {
          executive_summary: report.analysis.executive_summary,
          primary_driver_analysis: report.analysis.primary_driver_analysis,
          confidence_level: report.analysis.confidence_level,
          regulatory_flag: report.analysis.regulatory_flag,
          dominant_loss: report.impact_snapshot?.dominant_loss,
        },
      });
    }

    const fmtUSD = (n) => {
      const v = Number(n);
      if (!Number.isFinite(v)) return '—';
      return v.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      });
    };

    const platformBlock = platforms
      .map((p, i) => {
        const s = p.impact_snapshot;
        const sc = p.scores;
        return `
PLATFORM ${i + 1}: ${p.organization_name} — ${p.system_product_name} (${p.system_type || 'N/A'})
- AEA: ${sc.aeaScore ?? '—'}  |  AIS: ${sc.aisScore ?? '—'}  |  SPI: ${sc.spiScore ?? '—'}  |  CCS: ${sc.ccsScore ?? '—'}
- Daily Loss:   ${fmtUSD(s.daily)}
- Monthly Loss: ${fmtUSD(s.monthly)}
- Annual Loss:  ${fmtUSD(s.annual)}
- Effective Bounce Rate: ${s.effectiveBounceRate != null ? Number(s.effectiveBounceRate).toFixed(2) + '%' : '—'}
- Daily Suppressed Conversions: ${s.dailySuppressedConversions != null ? Number(s.dailySuppressedConversions).toFixed(2) : '—'}
- Dominant Loss Vector: ${s.dominant_loss || '—'}
- Confidence: ${p.analysis_summary.confidence_level || '—'}
- Executive Summary: ${p.analysis_summary.executive_summary || '—'}
`;
      })
      .join('\n');

    const platformNames = platforms.map((p) => p.organization_name).join(' | ');

    const prompt = `You are the senior C.A.S. (Cognitive Attentional Standard) Comparative Economic Analyst. You are producing a SIDE-BY-SIDE comparative economic impact report comparing the following ${platforms.length} platforms.

Comparison Title: "${title}"
${description ? `Context: ${description}` : ''}

PLATFORMS UNDER COMPARISON
==========================
${platformBlock}

REPORT REQUIREMENTS
===================
- Be explicit and EVIDENCE-BASED. Reference exact dollar figures, percentages, and scores from the data above.
- Identify the OBJECTIVELY better-performing platform on each dimension based on the supplied data.
- Lower CAS scores (AEA/AIS/SPI) and lower projected losses indicate BETTER performance.
- Higher AEA score actually means MORE equitable design (better). Higher AIS = WORSE. Higher SPI = WORSE.
- Do not invent numbers. Only reason from the provided values.
- Run a consistency / accuracy check on each underlying analysis and flag any internal inconsistencies you detect.

Return a JSON object with EXACTLY these fields:

{
  "overall_winner": "Name of the best-performing platform overall, with 2-3 sentence justification tied to specific scores and loss values.",
  "overall_loser": "Name of the worst-performing platform overall, with 2-3 sentence justification.",
  "ranked_platforms": [
    {"rank": 1, "name": "...", "rationale": "1-2 sentences citing the metrics that placed it here."},
    {"rank": 2, "name": "...", "rationale": "..."}
  ],
  "category_winners": {
    "lowest_annual_loss": {"platform": "...", "value": "$X", "delta_vs_worst": "$Y less than the worst performer"},
    "lowest_daily_loss": {"platform": "...", "value": "$X", "delta_vs_worst": "$Y less"},
    "best_AEA": {"platform": "...", "value": "score", "interpretation": "1 sentence"},
    "best_AIS": {"platform": "...", "value": "score", "interpretation": "1 sentence"},
    "best_SPI": {"platform": "...", "value": "score", "interpretation": "1 sentence"},
    "best_effective_bounce": {"platform": "...", "value": "X%", "interpretation": "1 sentence"}
  },
  "executive_comparison": "8-12 sentence narrative comparing all ${platforms.length} platforms. Reference exact figures. Name which platform is doing better and by how much in dollar terms.",
  "score_comparison_narrative": "6-9 sentences walking through how the AEA/AIS/SPI scores differ across platforms and what those differences imply for user experience and revenue.",
  "loss_vector_comparison": "5-8 sentences comparing the dominant loss vectors across the platforms. Identify any shared structural failures vs platform-specific issues.",
  "key_deltas": [
    {"metric": "Annual Loss", "best": "platform name + $", "worst": "platform name + $", "gap": "$X gap", "interpretation": "1 sentence"},
    {"metric": "AIS", "best": "...", "worst": "...", "gap": "...", "interpretation": "..."},
    {"metric": "SPI", "best": "...", "worst": "...", "gap": "...", "interpretation": "..."},
    {"metric": "Effective Bounce Rate", "best": "...", "worst": "...", "gap": "...", "interpretation": "..."}
  ],
  "per_platform_takeaways": [
    {"platform": "name", "doing_well": "1-2 sentences naming specific strengths from the data.", "needs_work": "1-2 sentences naming specific weaknesses from the data.", "top_action": "single concrete remediation."}
  ],
  "regulatory_comparison": "3-5 sentences comparing regulatory exposure across the platforms (DSA Art. 25, FTC unfair design, algorithmic accountability). Name which platforms are at higher exposure.",
  "consistency_and_accuracy_check": {
    "overall_rating": "High | Medium | Low",
    "rationale": "3-5 sentences. Did each underlying analysis cite its own scores correctly? Are the dominant loss vectors mathematically consistent with the score weights? Are confidence levels appropriate? Flag any contradiction between an analysis's narrative and its computed numbers.",
    "flagged_inconsistencies": ["Specific issue 1 if any", "Specific issue 2 if any"]
  },
  "overall_confidence": "High | Medium | Low",
  "overall_confidence_rationale": "2-3 sentences explaining the confidence rating for the comparison itself."
}`;

    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
      model: 'claude_opus_4_8',
      response_json_schema: {
        type: 'object',
        properties: {
          overall_winner: { type: 'string' },
          overall_loser: { type: 'string' },
          ranked_platforms: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                rank: { type: 'number' },
                name: { type: 'string' },
                rationale: { type: 'string' },
              },
            },
          },
          category_winners: { type: 'object' },
          executive_comparison: { type: 'string' },
          score_comparison_narrative: { type: 'string' },
          loss_vector_comparison: { type: 'string' },
          key_deltas: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                metric: { type: 'string' },
                best: { type: 'string' },
                worst: { type: 'string' },
                gap: { type: 'string' },
                interpretation: { type: 'string' },
              },
            },
          },
          per_platform_takeaways: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                platform: { type: 'string' },
                doing_well: { type: 'string' },
                needs_work: { type: 'string' },
                top_action: { type: 'string' },
              },
            },
          },
          regulatory_comparison: { type: 'string' },
          consistency_and_accuracy_check: {
            type: 'object',
            properties: {
              overall_rating: { type: 'string' },
              rationale: { type: 'string' },
              flagged_inconsistencies: { type: 'array', items: { type: 'string' } },
            },
          },
          overall_confidence: { type: 'string' },
          overall_confidence_rationale: { type: 'string' },
        },
        required: ['overall_winner', 'executive_comparison', 'consistency_and_accuracy_check'],
      },
    });

    const generated_at = new Date().toISOString();

    const saved = await base44.entities.EconomicImpactComparison.create({
      title,
      description: description || '',
      assessment_ids,
      platforms_snapshot: JSON.stringify(platforms),
      comparison_report: JSON.stringify({ analysis: result, generated_at }),
      generated_at,
    });

    return Response.json({
      comparison_id: saved.id,
      generated_at,
      analysis: result,
      platforms_count: platforms.length,
      platform_names: platformNames,
    });
  } catch (error) {
    console.error('[runEconomicImpactComparison] error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});