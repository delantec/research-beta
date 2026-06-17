import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      assessment_id,
      organization_name,
      system_product_name,
      system_type,
      aeaScore,
      aisScore,
      spiScore,
      ccsScore,
      inputs,
      impact,
      persist = true,
    } = body;

    if (!impact || aeaScore == null || aisScore == null || spiScore == null) {
      return Response.json(
        { error: 'Missing required scoring or impact data' },
        { status: 400 }
      );
    }

    const fmt = (n) =>
      Number(n).toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 2,
      });

    const vectorBlock = Object.entries(impact.summary)
      .map(
        ([k, v]) =>
          `- ${v.label}: ${fmt(v.dailyValue)}/day (${(
            (v.dailyValue / impact.daily) *
            100
          ).toFixed(1)}% of daily total). Mechanism: ${v.explanation} Traffic note: ${v.trafficNote}`
      )
      .join('\n');

    const prompt = `You are the senior C.A.S. (Cognitive Attentional Standard) Economic Analyst preparing a DETAILED economic impact report for the executive team and regulators.

REPORT REQUIREMENTS:
- Be EXPLICIT, DETAILED, and EVIDENCE-BASED. No vague language.
- Use ONLY the supplied numbers. Cite exact dollar figures, percentages, and ratios.
- Each section must reference specific values from the data provided.
- Long-form prose where requested. Do NOT truncate or summarize prematurely.
- Tie every claim back to AEA, AIS, SPI, CCS, traffic mechanics, or revenue mechanics.

CONTEXT
=======
Organization: ${organization_name || 'N/A'}
System: ${system_product_name || 'N/A'} (${system_type || 'N/A'})

C.A.S. SCORES (0-100)
=====================
AEA (Attention Equity Assessment): ${aeaScore} — higher = more equitable attention design
AIS (Algorithmic Inequity Score): ${aisScore} — higher = more harmful amplification
SPI (Social Pressure Index): ${spiScore} — higher = more coercive pressure
CCS (Composite Cognitive Standard, derived): ${Number(ccsScore).toFixed(1)}

TRAFFIC & REVENUE INPUTS
========================
Monthly Visits: ${Number(inputs.monthlyTraffic).toLocaleString()}
Avg Session Duration: ${inputs.avgSessionDuration}s
Bounce Rate: ${inputs.bounceRate}%
Conversion Rate: ${inputs.conversionRate}%
Avg Revenue / Conversion: $${inputs.avgRevenuePerConversion}
Avg User Hourly Wage: $${inputs.avgHourlyWage}

COMPUTED IMPACT
===============
Daily Loss:     ${fmt(impact.daily)}
Weekly Loss:    ${fmt(impact.weekly)}
Monthly Loss:   ${fmt(impact.monthly)}
Quarterly Loss: ${fmt(impact.quarterly)}
Annual Loss:    ${fmt(impact.annual)}

Effective Bounce Rate (AIS-amplified): ${impact.effectiveBounceRate.toFixed(2)}%
Daily Suppressed Conversions (SPI):    ${impact.dailySuppressedConversions.toFixed(2)}

LOSS VECTOR BREAKDOWN (daily)
=============================
${vectorBlock}

Dominant Loss Vector: ${impact.dominant_loss}

OUTPUT REQUIREMENTS
===================
Return a JSON object with these EXACT fields. Each text field has a minimum length — do not violate it.

{
  "executive_summary": "5-7 sentences. Name the organization, the system, the total annual loss in dollars, the dominant driver and its exact daily $ + share %, the effective bounce rate, the daily suppressed conversions, and the regulatory posture. Long-form prose, not bullets.",

  "primary_driver_analysis": "8-12 sentences. Explain in depth WHY the dominant vector dominates. Walk through the causal chain from the relevant C.A.S. scores → user behavior change → traffic metric shift → dollar outcome. Cite the exact baseline vs effective values where applicable.",

  "secondary_drivers": [
    "Long sentence describing vector 2: name, daily $, % share, mechanism, which score is responsible, suggested first remediation.",
    "Same for vector 3.",
    "Same for vector 4.",
    "Same for vector 5."
  ],

  "score_interaction_diagnosis": "6-9 sentences. Explain how AEA (${aeaScore}), AIS (${aisScore}), and SPI (${spiScore}) interact to produce the observed effective bounce rate of ${impact.effectiveBounceRate.toFixed(
      2
    )}% and the ${impact.dailySuppressedConversions.toFixed(
      2
    )} daily suppressed conversions. Identify which score is the structural bottleneck and which is the multiplier.",

  "traffic_mechanics_explanation": "4-6 sentences. Walk through how the monthly traffic of ${Number(
      inputs.monthlyTraffic
    ).toLocaleString()} visits flows through bounce, session depth, and conversion to produce the per-day numbers shown.",

  "revenue_at_risk_breakdown": {
    "daily": "${fmt(impact.daily)}",
    "weekly": "${fmt(impact.weekly)}",
    "monthly": "${fmt(impact.monthly)}",
    "quarterly": "${fmt(impact.quarterly)}",
    "annual": "${fmt(impact.annual)}",
    "narrative": "3-5 sentences explaining what the annual figure means in operational terms — e.g. equivalent FTEs, equivalent customer acquisition budget, or % of typical sector revenue."
  },

  "remediation_priorities": [
    {"priority": 1, "action": "Specific, named intervention (e.g. 'Replace infinite scroll on product feed with paginated 20-item view').", "target_score": "Which C.A.S. score this moves (AEA / AIS / SPI / CCS).", "expected_score_delta": "e.g. 'AIS -8 to -12 points'", "projected_daily_recovery": "$X-$Y range, justified by the dominant vector math.", "rationale": "3-4 sentences linking the action to the score delta to the dollar recovery.", "implementation_horizon": "e.g. '30 days', '60 days', '1 quarter'"},
    {"priority": 2, "action": "...", "target_score": "...", "expected_score_delta": "...", "projected_daily_recovery": "...", "rationale": "...", "implementation_horizon": "..."},
    {"priority": 3, "action": "...", "target_score": "...", "expected_score_delta": "...", "projected_daily_recovery": "...", "rationale": "...", "implementation_horizon": "..."},
    {"priority": 4, "action": "...", "target_score": "...", "expected_score_delta": "...", "projected_daily_recovery": "...", "rationale": "...", "implementation_horizon": "..."}
  ],

  "regulatory_flag": "4-6 sentences. If SPI > 60, state DSA Article 25 / FTC unfair-design / consumer protection exposure explicitly with the specific risk vector. If AIS > 60, address algorithmic accountability exposure. If both are below 60, state no current accrual but note watch thresholds.",

  "assumptions_and_limitations": "3-5 sentences. State what is assumed (e.g. linearity of AIS amplification on bounce, uniform conversion value, no seasonality adjustment) and what could shift the projection up or down by >20%.",

  "confidence_level": "High | Medium | Low",
  "confidence_rationale": "2-3 sentences explaining the confidence rating based on input completeness, score alignment, and how extreme the values are."
}`;

    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
      model: 'claude_opus_4_8',
      response_json_schema: {
        type: 'object',
        properties: {
          executive_summary: { type: 'string' },
          primary_driver_analysis: { type: 'string' },
          secondary_drivers: { type: 'array', items: { type: 'string' } },
          score_interaction_diagnosis: { type: 'string' },
          traffic_mechanics_explanation: { type: 'string' },
          revenue_at_risk_breakdown: {
            type: 'object',
            properties: {
              daily: { type: 'string' },
              weekly: { type: 'string' },
              monthly: { type: 'string' },
              quarterly: { type: 'string' },
              annual: { type: 'string' },
              narrative: { type: 'string' },
            },
          },
          remediation_priorities: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                priority: { type: 'number' },
                action: { type: 'string' },
                target_score: { type: 'string' },
                expected_score_delta: { type: 'string' },
                projected_daily_recovery: { type: 'string' },
                rationale: { type: 'string' },
                implementation_horizon: { type: 'string' },
              },
            },
          },
          regulatory_flag: { type: 'string' },
          assumptions_and_limitations: { type: 'string' },
          confidence_level: { type: 'string' },
          confidence_rationale: { type: 'string' },
        },
        required: [
          'executive_summary',
          'primary_driver_analysis',
          'remediation_priorities',
          'confidence_level',
        ],
      },
    });

    const generated_at = new Date().toISOString();
    const payload = {
      analysis: result,
      generated_at,
      inputs,
      scores: { aeaScore, aisScore, spiScore, ccsScore },
      impact_snapshot: {
        daily: impact.daily,
        weekly: impact.weekly,
        monthly: impact.monthly,
        quarterly: impact.quarterly,
        annual: impact.annual,
        effectiveBounceRate: impact.effectiveBounceRate,
        dailySuppressedConversions: impact.dailySuppressedConversions,
        dominant_loss: impact.dominant_loss,
      },
    };

    if (persist && assessment_id) {
      await base44.entities.Assessment.update(assessment_id, {
        economic_impact_report: JSON.stringify(payload),
        economic_impact_report_at: generated_at,
      });
    }

    return Response.json({ ...payload, persisted: !!(persist && assessment_id) });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});