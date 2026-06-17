/*
 * C.A.S. ENTERPRISE — Economic Impact Engine
 * Translates AEA / AIS / SPI / CCS scores + traffic and behavior metrics
 * into six daily dollar loss vectors, with explanatory narrative.
 *
 * SCOPE: Enterprise Dashboard / Enterprise assessments ONLY.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * METHODOLOGY NOTE (read before changing coefficients)
 * ─────────────────────────────────────────────────────────────────────────
 * This model has two categories of inputs:
 *
 *   1. MEASURED  — supplied by the assessor for the actual site/org
 *      (monthlyTraffic, avgSessionDuration, bounceRate, conversionRate,
 *      avgRevenuePerConversion, avgHourlyWage). These are facts about the
 *      organization being assessed, not estimates produced by this engine.
 *
 *   2. COEFFICIENTS — fixed multipliers, defined in COEFFICIENTS below, that
 *      convert a CAS score differential into a behavioral or financial
 *      effect (e.g. "how much does a 10-point AIS increase amplify bounce
 *      rate?"). Every one of these is currently an ASSUMPTION calibrated by
 *      the framework's author, not a value derived from an independent
 *      empirical study. None of them have been validated against observed
 *      conversion/revenue data from real organizations.
 *
 * Because (2) is unvalidated, every dollar figure this engine produces is
 * reported as a RANGE (low/mid/high), not a single point estimate, and the
 * provenance of each coefficient is attached to its output so a report
 * reader can see exactly which numbers are measured facts and which are
 * modeling assumptions. Do not remove the range or provenance fields when
 * modifying this file — that information is what makes the output
 * defensible to a skeptical reader (auditor, regulator, exec).
 *
 * To properly validate this model, the assumption-tier coefficients below
 * would need calibration against a dataset of real before/after site
 * changes (e.g. A/B tests removing dark patterns) with matched traffic and
 * conversion data. Until that exists, treat PROVISIONAL coefficients as
 * directional, not precise.
 * ─────────────────────────────────────────────────────────────────────────
 */

// ─── Coefficient Registry ───────────────────────────────────────────────
// Every multiplier used in the model lives here, tagged with:
//   value        — the number actually used in calculation
//   tier         — "ASSUMPTION" (author-calibrated, unvalidated) or
//                  "BENCHMARK" (sourced from external published research)
//   uncertainty  — +/- fractional range to apply for low/high bounds
//   rationale    — short plain-language explanation of the choice
//   source       — citation or "Internal calibration, pending validation"
export const COEFFICIENTS = {
  sessionDepthShare: {
    value: 0.30,
    tier: "ASSUMPTION",
    uncertainty: 0.50,
    rationale:
      "Share of an attention-deficit-affected session assumed lost to friction rather than completed.",
    source: "Internal calibration, pending validation against session-replay data.",
  },
  aisBounceAmplification: {
    value: 0.40,
    tier: "ASSUMPTION",
    uncertainty: 0.50,
    rationale:
      "Maximum fractional increase to baseline bounce rate attributable to algorithmic-inequity pressure at AIS=100.",
    source: "Internal calibration, pending validation against A/B test data.",
  },
  spiSuppressionFactor: {
    value: 0.25,
    tier: "ASSUMPTION",
    uncertainty: 0.50,
    rationale:
      "Maximum fractional suppression of conversion rate attributable to coercive-design pressure at SPI=100.",
    source: "Internal calibration, pending validation against A/B test data.",
  },
  reAcquisitionCostPerVisitor: {
    value: 1.85,
    tier: "BENCHMARK",
    uncertainty: 0.35,
    rationale:
      "Blended paid-channel cost to reacquire one visitor (CPC/CPM blended estimate).",
    source:
      "Directional industry paid-acquisition benchmarks (varies significantly by vertical and channel mix); treat as illustrative, not site-specific.",
  },
  regulatoryAccrualRate: {
    value: 0.0005,
    tier: "ASSUMPTION",
    uncertainty: 1.00,
    rationale:
      "Placeholder daily accrual rate applied to at-risk revenue once SPI crosses the 60-point regulatory-attention threshold. Not derived from any actual fine schedule or enforcement pattern.",
    source: "Internal placeholder — see note below; do not present as a legal/financial liability estimate.",
  },
  excessBounceRate: {
    value: 0.08,
    tier: "ASSUMPTION",
    uncertainty: 0.50,
    rationale:
      "Fraction of daily traffic assumed to bounce specifically due to AIS-driven pressure, scaled by AIS/100.",
    source: "Internal calibration, pending validation.",
  },
  productivityWasteMinutes: {
    value: 3.5,
    tier: "ASSUMPTION",
    uncertainty: 0.50,
    rationale:
      "Minutes of engaged-visitor time assumed wasted per unit of equity deficit, before scaling by avgHourlyWage.",
    source: "Internal calibration, pending validation against task-time studies.",
  },
  maxEffectiveBounce: {
    value: 0.95,
    tier: "ASSUMPTION",
    uncertainty: 0,
    rationale: "Hard ceiling preventing effective bounce rate from exceeding 95%.",
    source: "Modeling constraint, not an empirical claim.",
  },
};

function coef(key) {
  return COEFFICIENTS[key].value;
}

export function computeEconomicImpact({
  aeaScore,
  aisScore,
  spiScore,
  ccsScore, // eslint-disable-line no-unused-vars
  monthlyTraffic,
  avgSessionDuration,
  bounceRate,
  conversionRate,
  avgRevenuePerConversion,
  avgHourlyWage = 22,
}) {
  const dailyTraffic = monthlyTraffic / 30;
  const baselineBounce = bounceRate / 100;
  const conversionDec = conversionRate / 100;

  // Build breakdown at a given multiplier scale (1.0 = mid/calibrated case).
  // scale < 1 pulls every ASSUMPTION-tier coefficient toward its low bound;
  // scale > 1 pushes toward its high bound. BENCHMARK-tier coefficients use
  // their own (typically tighter) uncertainty band.
  function scaledCoef(key, direction) {
    const c = COEFFICIENTS[key];
    if (direction === 0) return c.value;
    return c.value * (1 + direction * c.uncertainty);
  }

  function computeAtScale(direction) {
    const sessionDepthShare = scaledCoef("sessionDepthShare", direction);
    const aisBounceAmplification = scaledCoef("aisBounceAmplification", direction);
    const spiSuppressionFactor = scaledCoef("spiSuppressionFactor", direction);
    const reAcquisitionCost = scaledCoef("reAcquisitionCostPerVisitor", direction);
    const regulatoryAccrualRate = scaledCoef("regulatoryAccrualRate", direction);
    const excessBounceRate = scaledCoef("excessBounceRate", direction);
    const productivityWasteMinutes = scaledCoef("productivityWasteMinutes", direction);
    const maxEffectiveBounce = coef("maxEffectiveBounce");

    // 1. Session Depth Loss
    const attentionDeficit = (100 - aeaScore) / 100;
    const lostSessionMinutes =
      dailyTraffic * attentionDeficit * (avgSessionDuration / 60) * sessionDepthShare;
    const sessionDepthLoss = lostSessionMinutes * (avgHourlyWage / 60);

    // 2. Bounce Amplification Loss
    const aisAmplification = 1 + (aisScore / 100) * aisBounceAmplification;
    const effectiveBounce = Math.min(maxEffectiveBounce, baselineBounce * aisAmplification);
    const amplifiedBounces = dailyTraffic * (effectiveBounce - baselineBounce);
    const bounceAmplificationLoss =
      amplifiedBounces * avgRevenuePerConversion * (conversionRate / 100);

    // 3. Conversion Suppression Loss
    const spiFactor = (spiScore / 100) * spiSuppressionFactor;
    const suppressedConversionRate = conversionDec * spiFactor;
    const dailySuppressedConversions = dailyTraffic * suppressedConversionRate;
    const conversionSuppressionLoss = dailySuppressedConversions * avgRevenuePerConversion;

    // 4. Re-engagement Cost Loss
    const excessBounce = dailyTraffic * (aisScore / 100) * excessBounceRate;
    const reEngagementCostLoss = excessBounce * reAcquisitionCost;

    // 5. Regulatory Exposure Accrual
    let regulatoryExposureAccrual = 0;
    if (spiScore > 60) {
      regulatoryExposureAccrual =
        (spiScore / 100) *
        regulatoryAccrualRate *
        monthlyTraffic *
        (avgRevenuePerConversion * (conversionRate / 100));
    }

    // 6. Productivity Drain Loss
    const equityDeficit = (100 - aeaScore) / 100;
    const engagedVisitors = dailyTraffic * (1 - baselineBounce);
    const wastedMinutesPerVisitor = equityDeficit * productivityWasteMinutes;
    const productivityDrainLoss =
      engagedVisitors * wastedMinutesPerVisitor * (avgHourlyWage / 60);

    const breakdown = {
      sessionDepthLoss,
      bounceAmplificationLoss,
      conversionSuppressionLoss,
      reEngagementCostLoss,
      regulatoryExposureAccrual,
      productivityDrainLoss,
    };

    const dailyTotal = Object.values(breakdown).reduce((a, b) => a + b, 0);

    return {
      breakdown,
      dailyTotal,
      effectiveBounce,
      dailySuppressedConversions,
      excessBounce,
    };
  }

  const low = computeAtScale(-1);
  const mid = computeAtScale(0);
  const high = computeAtScale(1);

  const dominant_loss = Object.entries(mid.breakdown).reduce(
    (top, [k, v]) => (v > top.v ? { k, v } : top),
    { k: "sessionDepthLoss", v: -Infinity }
  ).k;

  const trafficStr = Math.round(monthlyTraffic).toLocaleString();
  const dailyTrafficStr = Math.round(dailyTraffic).toLocaleString();
  const attentionDeficit = (100 - aeaScore) / 100;

  const summary = {
    sessionDepthLoss: {
      label: "Session Depth Loss",
      dailyValue: mid.breakdown.sessionDepthLoss,
      dailyLow: low.breakdown.sessionDepthLoss,
      dailyHigh: high.breakdown.sessionDepthLoss,
      coefficientKeys: ["sessionDepthShare"],
      explanation:
        "Cognitive friction from high attention load is assumed to be cutting user sessions short, eroding the value generated per visit.",
      trafficNote: `Across ~${dailyTrafficStr} daily visitors averaging ${avgSessionDuration}s per session, an attention deficit of ${(attentionDeficit * 100).toFixed(0)}% is modeled to translate into lost engagement time, using an unvalidated session-loss-share assumption (see coefficient notes).`,
    },
    bounceAmplificationLoss: {
      label: "Bounce Amplification Loss",
      dailyValue: mid.breakdown.bounceAmplificationLoss,
      dailyLow: low.breakdown.bounceAmplificationLoss,
      dailyHigh: high.breakdown.bounceAmplificationLoss,
      coefficientKeys: ["aisBounceAmplification", "maxEffectiveBounce"],
      explanation:
        "Algorithmic inequity (AIS) is modeled to amplify baseline bounce rate, pushing visitors out before they can convert.",
      trafficNote: `Baseline bounce of ${bounceRate}% is modeled to rise to an effective ${(mid.effectiveBounce * 100).toFixed(1)}% under AIS pressure (range ${(low.effectiveBounce * 100).toFixed(1)}–${(high.effectiveBounce * 100).toFixed(1)}%), based on an unvalidated amplification assumption.`,
    },
    conversionSuppressionLoss: {
      label: "Conversion Suppression Loss",
      dailyValue: mid.breakdown.conversionSuppressionLoss,
      dailyLow: low.breakdown.conversionSuppressionLoss,
      dailyHigh: high.breakdown.conversionSuppressionLoss,
      coefficientKeys: ["spiSuppressionFactor"],
      explanation:
        "Social pressure and coercive design patterns (SPI) are modeled to suppress completed actions that would otherwise convert.",
      trafficNote: `An estimated ${mid.dailySuppressedConversions.toFixed(1)} daily conversions (range ${low.dailySuppressedConversions.toFixed(1)}–${high.dailySuppressedConversions.toFixed(1)}) are modeled as suppressed across ${dailyTrafficStr} visitors at your current ${conversionRate}% conversion rate.`,
    },
    reEngagementCostLoss: {
      label: "Re-engagement Cost Loss",
      dailyValue: mid.breakdown.reEngagementCostLoss,
      dailyLow: low.breakdown.reEngagementCostLoss,
      dailyHigh: high.breakdown.reEngagementCostLoss,
      coefficientKeys: ["excessBounceRate", "reAcquisitionCostPerVisitor"],
      explanation:
        "Users bouncing due to modeled attention-based harm would need to be reacquired through paid channels at a blended industry cost.",
      trafficNote: `Approximately ${Math.round(mid.excessBounce).toLocaleString()} excess daily bounces attributed to AIS pressure are modeled as needing re-acquisition at a benchmark cost per visitor (see coefficient notes for source caveats).`,
    },
    regulatoryExposureAccrual: {
      label: "Regulatory Exposure Accrual",
      dailyValue: mid.breakdown.regulatoryExposureAccrual,
      dailyLow: low.breakdown.regulatoryExposureAccrual,
      dailyHigh: high.breakdown.regulatoryExposureAccrual,
      coefficientKeys: ["regulatoryAccrualRate"],
      explanation:
        spiScore > 60
          ? "SPI exceeds the 60-point threshold used by this model to flag elevated regulatory-attention risk. This figure is a directional placeholder, not a legal or actuarial liability estimate."
          : "SPI is below the 60-point threshold; no regulatory accrual is modeled.",
      trafficNote:
        spiScore > 60
          ? `Applied to ${trafficStr} monthly visitors at an SPI of ${spiScore}; this dollar figure uses a placeholder accrual rate and should not be cited as an actual fine or liability estimate without independent legal review.`
          : `At an SPI of ${spiScore}, no regulatory accrual applies to ${trafficStr} monthly visitors under this model.`,
    },
    productivityDrainLoss: {
      label: "Productivity Drain Loss",
      dailyValue: mid.breakdown.productivityDrainLoss,
      dailyLow: low.breakdown.productivityDrainLoss,
      dailyHigh: high.breakdown.productivityDrainLoss,
      coefficientKeys: ["productivityWasteMinutes"],
      explanation:
        "Equity deficits are modeled to create friction for engaged users trying to complete tasks, wasting their time and conversion potential.",
      trafficNote: `Across ~${Math.round(dailyTraffic * (1 - baselineBounce)).toLocaleString()} engaged daily visitors, each is modeled to lose time to avoidable friction at a $${avgHourlyWage}/hr labor cost, using an unvalidated minutes-wasted assumption.`,
    },
  };

  return {
    daily: mid.dailyTotal,
    dailyLow: low.dailyTotal,
    dailyHigh: high.dailyTotal,
    weekly: mid.dailyTotal * 7,
    weeklyLow: low.dailyTotal * 7,
    weeklyHigh: high.dailyTotal * 7,
    monthly: mid.dailyTotal * 30,
    monthlyLow: low.dailyTotal * 30,
    monthlyHigh: high.dailyTotal * 30,
    quarterly: mid.dailyTotal * 91,
    quarterlyLow: low.dailyTotal * 91,
    quarterlyHigh: high.dailyTotal * 91,
    annual: mid.dailyTotal * 365,
    annualLow: low.dailyTotal * 365,
    annualHigh: high.dailyTotal * 365,
    breakdown: mid.breakdown,
    breakdownLow: low.breakdown,
    breakdownHigh: high.breakdown,
    summary,
    dominant_loss,
    effectiveBounceRate: mid.effectiveBounce * 100,
    effectiveBounceRateLow: low.effectiveBounce * 100,
    effectiveBounceRateHigh: high.effectiveBounce * 100,
    dailySuppressedConversions: mid.dailySuppressedConversions,
    methodology: {
      measuredInputs: [
        "monthlyTraffic",
        "avgSessionDuration",
        "bounceRate",
        "conversionRate",
        "avgRevenuePerConversion",
        "avgHourlyWage",
      ],
      coefficients: COEFFICIENTS,
      note:
        "Dollar figures combine measured organizational inputs with assumption-tier coefficients that have not yet been validated against independent conversion/revenue data. Ranges reflect the stated uncertainty band on each coefficient, not a statistical confidence interval. Treat point estimates as directional, not precise.",
    },
  };
}