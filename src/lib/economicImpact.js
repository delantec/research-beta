/*
 * C.A.S. ENTERPRISE — Economic Impact Engine
 * Translates AEA / AIS / SPI / CCS scores + traffic and behavior metrics
 * into six daily dollar loss vectors, with explanatory narrative.
 *
 * SCOPE: Enterprise Dashboard / Enterprise assessments ONLY.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * COEFFICIENT SOURCE OF TRUTH
 * ─────────────────────────────────────────────────────────────────────────
 * This file shares its coefficient values, validation status, and rationale
 * text with `economicImpactEstimator.js` via the COEFFICIENTS import below.
 * The two files use different formulas (this one is driven directly by
 * AEA/AIS/SPI scores; the estimator takes pre-computed visitor/conversion
 * inputs), but both should always report identical coefficient values and
 * identical justifications. Do not hardcode a coefficient value here — pull
 * it from COEFFICIENTS so the two engines cannot drift out of sync.
 *
 * Every dollar figure below is returned as a low/base/high range, not a
 * single point estimate, because the underlying coefficients are
 * documented initial parameters pending empirical validation (see
 * economicImpactEstimator.js for the full rationale on each one). Treat the
 * range, not the midpoint, as the result.
 * ─────────────────────────────────────────────────────────────────────────
 */

import { COEFFICIENTS } from "./economicImpactEstimator";

// Uncertainty band applied to unvalidated coefficients (±20%), matching
// economicImpactEstimator.js so ranges are consistent across both engines.
const UNCERTAINTY_BAND = 0.20;

function rangeOf(baseValue, validated) {
  if (validated) return { low: baseValue, base: baseValue, high: baseValue };
  return {
    low: baseValue * (1 - UNCERTAINTY_BAND),
    base: baseValue,
    high: baseValue * (1 + UNCERTAINTY_BAND),
  };
}

function sumRanges(ranges) {
  return ranges.reduce(
    (acc, r) => ({ low: acc.low + r.low, base: acc.base + r.base, high: acc.high + r.high }),
    { low: 0, base: 0, high: 0 }
  );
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
  const C = COEFFICIENTS;
  const dailyTraffic = monthlyTraffic / 30;
  const baselineBounce = bounceRate / 100;
  const conversionDec = conversionRate / 100;

  // 1. Session Depth Loss
  const attentionDeficit = (100 - aeaScore) / 100;
  const lostSessionMinutes =
    dailyTraffic * attentionDeficit * (avgSessionDuration / 60) * C.sessionDepthLossRate.value;
  const sessionDepthLossBase = lostSessionMinutes * (avgHourlyWage / 60);
  const sessionDepthLoss = rangeOf(sessionDepthLossBase, C.sessionDepthLossRate.validated);

  // 2. Bounce Amplification Loss
  const aisAmplification = 1 + (aisScore / 100) * C.bounceAmplification.value;
  const effectiveBounce = Math.min(0.95, baselineBounce * aisAmplification);
  const amplifiedBounces = dailyTraffic * (effectiveBounce - baselineBounce);
  const bounceAmplificationLossBase =
    amplifiedBounces * avgRevenuePerConversion * conversionDec;
  const bounceAmplificationLoss = rangeOf(
    bounceAmplificationLossBase,
    C.bounceAmplification.validated
  );

  // 3. Conversion Suppression Loss
  const spiSuppressionFactor = (spiScore / 100) * C.conversionSuppression.value;
  const suppressedConversionRate = conversionDec * spiSuppressionFactor;
  const dailySuppressedConversions = dailyTraffic * suppressedConversionRate;
  const conversionSuppressionLossBase = dailySuppressedConversions * avgRevenuePerConversion;
  const conversionSuppressionLoss = rangeOf(
    conversionSuppressionLossBase,
    C.conversionSuppression.validated
  );

  // 4. Re-engagement Cost Loss
  const reAcquisitionCost = C.reacquisitionCost.value;
  const excessBounce = dailyTraffic * (aisScore / 100) * C.excessBounceRate.value;
  const reEngagementCostLossBase = excessBounce * reAcquisitionCost;
  const reEngagementValidated = C.excessBounceRate.validated && C.reacquisitionCost.validated;
  const reEngagementCostLoss = rangeOf(reEngagementCostLossBase, reEngagementValidated);

  // 5. Regulatory Exposure Accrual
  let regulatoryExposureAccrualBase = 0;
  if (spiScore > C.regulatoryThreshold.value) {
    regulatoryExposureAccrualBase =
      (spiScore / 100) *
      C.regulatoryExposureRate.value *
      monthlyTraffic *
      (avgRevenuePerConversion * conversionDec);
  }
  const regulatoryValidated =
    C.regulatoryExposureRate.validated && C.regulatoryThreshold.validated;
  const regulatoryExposureAccrual = rangeOf(regulatoryExposureAccrualBase, regulatoryValidated);

  // 6. Productivity Drain Loss
  const equityDeficit = (100 - aeaScore) / 100;
  const engagedVisitors = dailyTraffic * (1 - baselineBounce);
  const wastedMinutesPerVisitor = equityDeficit * C.wastedMinutesPerVisitor.value;
  const productivityDrainLossBase =
    engagedVisitors * wastedMinutesPerVisitor * (avgHourlyWage / 60);
  const productivityDrainLoss = rangeOf(
    productivityDrainLossBase,
    C.wastedMinutesPerVisitor.validated
  );

  const breakdown = {
    sessionDepthLoss,
    bounceAmplificationLoss,
    conversionSuppressionLoss,
    reEngagementCostLoss,
    regulatoryExposureAccrual,
    productivityDrainLoss,
  };

  const total = sumRanges(Object.values(breakdown));

  const allValidated = Object.values(C).every((c) => c.validated);
  const confidence = allValidated ? "validated" : "estimate";

  const dominant_loss = Object.entries(breakdown).reduce(
    (top, [k, v]) => (v.base > top.v ? { k, v: v.base } : top),
    { k: "sessionDepthLoss", v: -Infinity }
  ).k;

  const sensitivity = Object.entries(breakdown)
    .map(([name, r]) => ({ name, swing: r.high - r.low }))
    .sort((a, b) => b.swing - a.swing);

  const trafficStr = Math.round(monthlyTraffic).toLocaleString();
  const dailyTrafficStr = Math.round(dailyTraffic).toLocaleString();

  const fmt = (n) => `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  const summaryLine =
    confidence === "estimate"
      ? `Estimated economic impact: ${fmt(total.base)}/day (range ${fmt(total.low)}–${fmt(total.high)}). MODELED ESTIMATE using documented initial parameters — treat the range, not the midpoint, as the result.`
      : `Economic impact: ${fmt(total.base)}/day (range ${fmt(total.low)}–${fmt(total.high)}).`;

  const summary = {
    sessionDepthLoss: {
      label: "Session Depth Loss",
      dailyValue: sessionDepthLoss.base,
      dailyLow: sessionDepthLoss.low,
      dailyHigh: sessionDepthLoss.high,
      coefficient: "sessionDepthLossRate",
      explanation:
        "Cognitive friction from high attention load is modeled to be cutting user sessions short, eroding the value generated per visit.",
      trafficNote: `Across ~${dailyTrafficStr} daily visitors averaging ${avgSessionDuration}s per session, an attention deficit of ${(attentionDeficit * 100).toFixed(0)}% is modeled to translate into lost engagement time, using a documented initial-parameter loss rate (see coefficient rationale).`,
    },
    bounceAmplificationLoss: {
      label: "Bounce Amplification Loss",
      dailyValue: bounceAmplificationLoss.base,
      dailyLow: bounceAmplificationLoss.low,
      dailyHigh: bounceAmplificationLoss.high,
      coefficient: "bounceAmplification",
      explanation:
        "Algorithmic inequity (AIS) is modeled to amplify your baseline bounce rate, pushing visitors out before they can convert.",
      trafficNote: `Your baseline bounce of ${bounceRate}% is modeled to rise to an effective ${(effectiveBounce * 100).toFixed(1)}% under AIS pressure, based on a documented initial-parameter amplification factor.`,
    },
    conversionSuppressionLoss: {
      label: "Conversion Suppression Loss",
      dailyValue: conversionSuppressionLoss.base,
      dailyLow: conversionSuppressionLoss.low,
      dailyHigh: conversionSuppressionLoss.high,
      coefficient: "conversionSuppression",
      explanation:
        "Social pressure and coercive design patterns (SPI) are modeled to suppress completed actions that would otherwise convert.",
      trafficNote: `An estimated ${dailySuppressedConversions.toFixed(1)} daily conversions are modeled as suppressed across ${dailyTrafficStr} visitors at your current ${conversionRate}% conversion rate.`,
    },
    reEngagementCostLoss: {
      label: "Re-engagement Cost Loss",
      dailyValue: reEngagementCostLoss.base,
      dailyLow: reEngagementCostLoss.low,
      dailyHigh: reEngagementCostLoss.high,
      coefficient: "excessBounceRate + reacquisitionCost",
      explanation:
        "Users bouncing due to modeled attention-based harm would need to be reacquired through paid channels at a benchmark per-visitor cost.",
      trafficNote: `Approximately ${Math.round(excessBounce).toLocaleString()} excess daily bounces attributed to AIS pressure are modeled as needing re-acquisition at ~$${reAcquisitionCost.toFixed(2)} per visitor (the reacquisitionCost coefficient is the easiest in this model to replace with your actual marketing spend ÷ users reacquired).`,
    },
    regulatoryExposureAccrual: {
      label: "Regulatory Exposure Accrual",
      dailyValue: regulatoryExposureAccrual.base,
      dailyLow: regulatoryExposureAccrual.low,
      dailyHigh: regulatoryExposureAccrual.high,
      coefficient: "regulatoryExposureRate + regulatoryThreshold",
      explanation:
        spiScore > C.regulatoryThreshold.value
          ? `SPI exceeds the ${C.regulatoryThreshold.value}-point threshold used by this model to flag elevated regulatory-attention risk. This figure is a directional placeholder pending grounding in actual statute, enforcement precedent, or legal counsel — it is not a legal or actuarial liability estimate.`
          : `SPI is below the ${C.regulatoryThreshold.value}-point threshold; no regulatory accrual is modeled.`,
      trafficNote:
        spiScore > C.regulatoryThreshold.value
          ? `Applied to ${trafficStr} monthly visitors at an SPI of ${spiScore}; do not cite this figure as an actual fine or liability estimate without independent legal review.`
          : `At an SPI of ${spiScore}, no regulatory accrual applies to ${trafficStr} monthly visitors under this model.`,
    },
    productivityDrainLoss: {
      label: "Productivity Drain Loss",
      dailyValue: productivityDrainLoss.base,
      dailyLow: productivityDrainLoss.low,
      dailyHigh: productivityDrainLoss.high,
      coefficient: "wastedMinutesPerVisitor",
      explanation:
        "Equity deficits are modeled to create friction for engaged users trying to complete tasks, wasting their time and conversion potential.",
      trafficNote: `Across ~${Math.round(engagedVisitors).toLocaleString()} engaged daily visitors, each is modeled to lose an average of ${wastedMinutesPerVisitor.toFixed(1)} minutes to avoidable friction at a $${avgHourlyWage}/hr labor cost — this is the softest coefficient in the model (see rationale).`,
    },
  };

  return {
    daily: total.base,
    dailyLow: total.low,
    dailyHigh: total.high,
    weekly: total.base * 7,
    weeklyLow: total.low * 7,
    weeklyHigh: total.high * 7,
    monthly: total.base * 30,
    monthlyLow: total.low * 30,
    monthlyHigh: total.high * 30,
    quarterly: total.base * 91,
    quarterlyLow: total.low * 91,
    quarterlyHigh: total.high * 91,
    annual: total.base * 365,
    annualLow: total.low * 365,
    annualHigh: total.high * 365,
    breakdown,
    summary,
    dominant_loss,
    sensitivity,
    confidence,
    summaryLine,
    effectiveBounceRate: effectiveBounce * 100,
    dailySuppressedConversions,
    coefficients: C,
  };
}