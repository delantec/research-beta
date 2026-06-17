/*
 * C.A.S. ENTERPRISE — Economic Impact Engine
 * Translates AEA / AIS / SPI / CCS scores + traffic and behavior metrics
 * into six daily dollar loss vectors, with explanatory narrative.
 *
 * SCOPE: Enterprise Dashboard / Enterprise assessments ONLY.
 */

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

  // 1. Session Depth Loss
  const attentionDeficit = (100 - aeaScore) / 100;
  const lostSessionMinutes =
    dailyTraffic * attentionDeficit * (avgSessionDuration / 60) * 0.30;
  const sessionDepthLoss = lostSessionMinutes * (avgHourlyWage / 60);

  // 2. Bounce Amplification Loss
  const aisAmplification = 1 + (aisScore / 100) * 0.40;
  const effectiveBounce = Math.min(0.95, baselineBounce * aisAmplification);
  const amplifiedBounces = dailyTraffic * (effectiveBounce - baselineBounce);
  const bounceAmplificationLoss =
    amplifiedBounces * avgRevenuePerConversion * (conversionRate / 100);

  // 3. Conversion Suppression Loss
  const spiSuppressionFactor = (spiScore / 100) * 0.25;
  const suppressedConversionRate = conversionDec * spiSuppressionFactor;
  const dailySuppressedConversions = dailyTraffic * suppressedConversionRate;
  const conversionSuppressionLoss =
    dailySuppressedConversions * avgRevenuePerConversion;

  // 4. Re-engagement Cost Loss
  const reAcquisitionCost = 1.85;
  const excessBounce = dailyTraffic * (aisScore / 100) * 0.08;
  const reEngagementCostLoss = excessBounce * reAcquisitionCost;

  // 5. Regulatory Exposure Accrual
  let regulatoryExposureAccrual = 0;
  if (spiScore > 60) {
    regulatoryExposureAccrual =
      (spiScore / 100) *
      0.0005 *
      monthlyTraffic *
      (avgRevenuePerConversion * (conversionRate / 100));
  }

  // 6. Productivity Drain Loss
  const equityDeficit = (100 - aeaScore) / 100;
  const engagedVisitors = dailyTraffic * (1 - baselineBounce);
  const wastedMinutesPerVisitor = equityDeficit * 3.5;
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

  const dominant_loss = Object.entries(breakdown).reduce(
    (top, [k, v]) => (v > top.v ? { k, v } : top),
    { k: "sessionDepthLoss", v: -Infinity }
  ).k;

  const trafficStr = Math.round(monthlyTraffic).toLocaleString();
  const dailyTrafficStr = Math.round(dailyTraffic).toLocaleString();

  const summary = {
    sessionDepthLoss: {
      label: "Session Depth Loss",
      dailyValue: sessionDepthLoss,
      explanation:
        "Cognitive friction from high attention load is cutting user sessions short, eroding the value generated per visit.",
      trafficNote: `Across ~${dailyTrafficStr} daily visitors averaging ${avgSessionDuration}s per session, an attention deficit of ${(attentionDeficit * 100).toFixed(0)}% translates into measurable lost engagement time.`,
    },
    bounceAmplificationLoss: {
      label: "Bounce Amplification Loss",
      dailyValue: bounceAmplificationLoss,
      explanation:
        "Algorithmic inequity (AIS) is amplifying your baseline bounce rate, pushing visitors out before they can convert.",
      trafficNote: `Your baseline bounce of ${bounceRate}% rises to an effective ${(effectiveBounce * 100).toFixed(1)}% under AIS pressure, costing additional conversions every day at $${avgRevenuePerConversion} each.`,
    },
    conversionSuppressionLoss: {
      label: "Conversion Suppression Loss",
      dailyValue: conversionSuppressionLoss,
      explanation:
        "Social pressure and coercive design patterns (SPI) are suppressing completed actions that would otherwise convert.",
      trafficNote: `An estimated ${dailySuppressedConversions.toFixed(1)} of your daily conversions are being suppressed across ${dailyTrafficStr} visitors at your current ${conversionRate}% conversion rate.`,
    },
    reEngagementCostLoss: {
      label: "Re-engagement Cost Loss",
      dailyValue: reEngagementCostLoss,
      explanation:
        "Users bouncing due to attention-based harm must be reacquired through paid channels at industry-average cost.",
      trafficNote: `Approximately ${Math.round(excessBounce).toLocaleString()} excess daily bounces driven by AIS pressure need to be re-acquired at ~$${reAcquisitionCost.toFixed(2)} per visitor.`,
    },
    regulatoryExposureAccrual: {
      label: "Regulatory Exposure Accrual",
      dailyValue: regulatoryExposureAccrual,
      explanation:
        spiScore > 60
          ? "SPI exceeds the 60-point threshold, accruing daily DSA and consumer-protection liability exposure."
          : "SPI is below the 60-point threshold; no regulatory exposure is currently accruing.",
      trafficNote:
        spiScore > 60
          ? `Applied to your ${trafficStr} monthly visitors at an SPI of ${spiScore}, exposure compounds daily against expected conversion revenue.`
          : `At an SPI of ${spiScore}, no regulatory accrual applies to your ${trafficStr} monthly visitors.`,
    },
    productivityDrainLoss: {
      label: "Productivity Drain Loss",
      dailyValue: productivityDrainLoss,
      explanation:
        "Equity deficits create friction for engaged users trying to complete tasks, wasting their time and your conversion potential.",
      trafficNote: `Across ~${Math.round(engagedVisitors).toLocaleString()} engaged daily visitors, each loses an average of ${wastedMinutesPerVisitor.toFixed(1)} minutes to avoidable friction at a ${avgHourlyWage}/hr labor cost.`,
    },
  };

  return {
    daily: dailyTotal,
    weekly: dailyTotal * 7,
    monthly: dailyTotal * 30,
    quarterly: dailyTotal * 91,
    annual: dailyTotal * 365,
    breakdown,
    summary,
    dominant_loss,
    effectiveBounceRate: effectiveBounce * 100,
    dailySuppressedConversions,
  };
}