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
      organization_name,
      system_product_name,
      system_type,
      aeaScore,
      aisScore,
      spiScore,
      ccsScore,
      inputs,
      impact,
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
          ).toFixed(1)}% of daily total)`
      )
      .join('\n');

    const prompt = `You are a senior C.A.S. (Cognitive Attentional Standard) economic analyst.
Your task is to produce a PRECISE, EVIDENCE-BASED economic impact analysis grounded in the numbers provided.

CRITICAL RULES:
- Do NOT invent numbers. Use only the values supplied.
- Be specific to this organization and system.
- Cite exact dollar figures and percentages from the data.
- Identify the single dominant loss vector and explain causation in plain English.
- Recommend remediation only where the data justifies it (high vector share or >60 SPI).
- Calibrate confidence honestly based on input quality.

CONTEXT
=======
Organization: ${organization_name || 'N/A'}
System: ${system_product_name || 'N/A'} (${system_type || 'N/A'})

C.A.S. SCORES (0-100)
=====================
AEA (Attention Equity): ${aeaScore} — higher = more equitable attention design
AIS (Algorithmic Inequity): ${aisScore} — higher = more harmful amplification
SPI (Social Pressure Index): ${spiScore} — higher = more coercive pressure
CCS (Composite Cognitive Standard, derived): ${ccsScore.toFixed(1)}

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
Return a JSON object with these exact fields:
{
  "executive_summary": "2-3 precise sentences naming the organization, total annual loss, and the dominant driver with exact share %.",
  "primary_driver_analysis": "3-4 sentences explaining WHY this vector dominates, linking specific C.A.S. scores and traffic metrics to the dollar outcome.",
  "secondary_drivers": ["bullet 1 (vector + $/day + 1-line causation)", "bullet 2", "bullet 3"],
  "score_interaction_diagnosis": "2-3 sentences on how AEA, AIS, and SPI interact to produce the observed effective bounce rate and suppressed conversions.",
  "remediation_priorities": [
    {"priority": 1, "action": "specific intervention", "projected_daily_recovery": "$X-$Y range", "rationale": "1 sentence"},
    {"priority": 2, "action": "...", "projected_daily_recovery": "...", "rationale": "..."},
    {"priority": 3, "action": "...", "projected_daily_recovery": "...", "rationale": "..."}
  ],
  "regulatory_flag": "1-2 sentences. If SPI > 60, state DSA/consumer protection exposure explicitly; otherwise state no current accrual.",
  "confidence_level": "High | Medium | Low",
  "confidence_rationale": "1 sentence explaining the confidence rating based on input completeness and score alignment."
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
          remediation_priorities: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                priority: { type: 'number' },
                action: { type: 'string' },
                projected_daily_recovery: { type: 'string' },
                rationale: { type: 'string' },
              },
            },
          },
          regulatory_flag: { type: 'string' },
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

    return Response.json({ analysis: result });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});