// src/lib/economicImpactEstimator.js
//
// Economic Impact Estimator — C.A.S. (Cognitive Attentional Standard)
// Author / Originator: Delante Clark
//
// EPISTEMIC STATUS:
// All coefficients below are DOCUMENTED INITIAL PARAMETERS, each with a stated
// derivation rationale, pending empirical validation against measured platform
// data. They are NOT presented as empirically confirmed facts. This is a
// standard, defensible status for a new quantitative framework.
//
// Where a value is derived, the framework uses a bounded scenario-band method:
// impact is classified into named bands with explicit cutoffs, and the value is
// taken as the midpoint of the applicable band. Band boundaries are author-
// defined design parameters; resulting values await empirical validation.
//
// TO UPGRADE A COEFFICIENT TO VALIDATED:
//   1. Measure it from real data (A/B test, cohort analysis, finance records)
//   2. Set status: 'validated', validated: true
//   3. Record the data source in `source`
// Do NOT set validated: true without measured evidence.

export const COEFFICIENTS = {
  // ---- FINALIZED WITH YOUR REASONING ----
  sessionDepthLossRate: {
    value: 0.30,
    validated: false,
    status: 'initial_parameter',
    rationale:
      'Loss rate representing economic degradation that is substantial but non-catastrophic. ' +
      'Rather than selecting a value freely, impact is classified into bounded scenario bands ' +
      'defined by the framework author: minor (<0.20), moderate (0.20–0.40), and severe (>0.40). ' +
      'The modeled condition falls in the moderate-impact regime, and 0.30 is taken as the ' +
      'midpoint of that band — a central estimate within the most plausible regime rather than ' +
      'an extreme case. The band boundaries are author-defined design parameters; the resulting ' +
      'midpoint value (0.30) is pending empirical validation against measured platform data.',
    source: '',
  },

  // ---- PLACEHOLDER RATIONALE — REPLACE WITH YOUR OWN REASONING ----
  bounceAmplification: {
    value: 0.40,
    validated: false,
    status: 'initial_parameter',
    rationale:
      'PLACEHOLDER (author to confirm): Bounce amplification under attention-interfering ' +
      'conditions. Using the scenario-band method — low (<0.25), moderate (0.25–0.55), ' +
      'high (>0.55) — 0.40 sits near the center of the moderate amplification band. Band ' +
      'boundaries are author-defined; value pending empirical (A/B) validation.',
    source: '',
  },

  // ---- PLACEHOLDER RATIONALE — REPLACE WITH YOUR OWN REASONING ----
  conversionSuppression: {
    value: 0.25,
    validated: false,
    status: 'initial_parameter',
    rationale:
      'PLACEHOLDER (author to confirm): Fraction of conversions suppressed under safeguard ' +
      'deficit. Scenario bands — minor (<0.15), moderate (0.15–0.35), severe (>0.35); 0.25 is ' +
      'the midpoint of the moderate band. Band boundaries author-defined; pending validation ' +
      'against segmented funnel data.',
    source: '',
  },

  // ---- PLACEHOLDER RATIONALE — REPLACE WITH YOUR OWN REASONING ----
  excessBounceRate: {
    value: 0.08,
    validated: false,
    status: 'initial_parameter',
    rationale:
      'PLACEHOLDER (author to confirm): Excess bounce attributed to re-engagement loss. ' +
      'Conservative low-band estimate. Band boundaries author-defined; pending A/B validation.',
    source: '',
  },

  // ---- MEASURABLE NOW — SHOULD BE VALIDATED FROM FINANCE DATA ----
  reacquisitionCost: {
    value: 1.85,
    validated: false,
    status: 'initial_parameter',
    rationale:
      'Per-user reacquisition cost. NOTE: this is directly measurable — replace with actual ' +
      'marketing spend ÷ users reacquired from finance/marketing records and set status to ' +
      'validated. Until then it remains an initial parameter.',
    source: '',
  },

  // ---- PLACEHOLDER RATIONALE — REPLACE WITH YOUR OWN REASONING ----
  wastedMinutesPerVisitor: {
    value: 3.5,
    validated: false,
    status: 'initial_parameter',
    rationale:
      'PLACEHOLDER (author to confirm): Wasted minutes per visitor on attention-degraded ' +
      'flows. Softest parameter in the model; expert-judgment estimate pending instrumentation. ' +
      'Band boundaries author-defined; value pending measurement.',
    source: '',
  },

  // ---- PLACEHOLDER RATIONALE — GROUND IN REAL REGULATORY BASIS ----
  regulatoryExposureRate: {
    value: 0.0005,
    validated: false,
    status: 'initial_parameter',
    rationale:
      'PLACEHOLDER (author to confirm): Per-visitor regulatory exposure rate. Should be ' +
      'grounded in an actual regulatory framework or legal counsel rather than the band method. ' +
      'Pending substantiation.',
    source: '',
  },

  // ---- PLACEHOLDER RATIONALE — MAP TO A REAL COMPLIANCE RULE ----
  regulatoryThreshold: {
    value: 60,
    validated: false,
    status: 'initial_parameter',
    rationale:
      'PLACEHOLDER (author to confirm): Visitor threshold above which regulatory exposure ' +
      'applies. Should map to a real compliance rule if one exists. Pending substantiation.',
    source: '',
  },
};

// Uncertainty band applied to unvalidated coefficients (±20%).
const UNCERTAINTY_BAND = 0.20;

// Seasonality as a structural input (1.0 = no adjustment).
const DEFAULT_SEASONALITY = 1.0;

/** Build a low/base/high range for one dollar component. */
function toRange(baseValue, validated) {
  if (validated) {
    return { low: baseValue, base: baseValue, high: baseValue };
  }
  return {
    low: baseValue * (1 - UNCERTAINTY_BAND),
    base: baseValue,
    high: baseValue * (1 + UNCERTAINTY_BAND),
  };
}

function sumRanges(ranges) {
  return ranges.reduce(
    (acc, r) => ({
      low: acc.low + r.low,
      base: acc.base + r.base,
      high: acc.high + r.high,
    }),
    { low: 0, base: 0, high: 0 }
  );
}

/**
 * Estimate economic impact.
 *
 * @param {Object} input
 * @param {number} input.visitors             Total visitors in period
 * @param {number} input.attentionDeficitMin  Attention-deficit minutes (AIS-driven)
 * @param {number} input.baselineBounce       Baseline bounce rate (0–1)
 * @param {number} input.baselineConversions  Conversions without suppression
 * @param {number} input.conversionValue      $ value per conversion
 * @param {number} [input.minuteValue]        $ value per visitor-minute (default 0.50)
 * @param {number} [input.seasonality]        Seasonality multiplier (default 1.0)
 * @returns {Object} structured estimate with ranges, confidence, sensitivity
 */
export function estimateEconomicImpact(input) {
  const {
    visitors,
    attentionDeficitMin,
    baselineBounce,
    baselineConversions,
    conversionValue,
    minuteValue = 0.5,
    seasonality = DEFAULT_SEASONALITY,
  } = input;

  const C = COEFFICIENTS;

  // Component 1: Session Depth Loss
  const sessionDepthBase =
    attentionDeficitMin * C.sessionDepthLossRate.value * minuteValue * seasonality;
  const sessionDepth = toRange(sessionDepthBase, C.sessionDepthLossRate.validated);

  // Component 2: Bounce Amplification Loss
  const amplifiedBounce = baselineBounce * (1 + C.bounceAmplification.value);
  const bounceLossBase =
    (amplifiedBounce - baselineBounce) * visitors * conversionValue * seasonality;
  const bounceLoss = toRange(bounceLossBase, C.bounceAmplification.validated);

  // Component 3: Conversion Suppression Loss
  const convLossBase =
    baselineConversions * C.conversionSuppression.value * conversionValue * seasonality;
  const conversionLoss = toRange(convLossBase, C.conversionSuppression.validated);

  // Component 4: Re-engagement Loss
  const reengageBase =
    visitors * C.excessBounceRate.value * C.reacquisitionCost.value * seasonality;
  const reengageValidated =
    C.excessBounceRate.validated && C.reacquisitionCost.validated;
  const reengagementLoss = toRange(reengageBase, reengageValidated);

  // Component 5: Productivity Drain Loss
  const productivityBase =
    visitors * C.wastedMinutesPerVisitor.value * minuteValue * seasonality;
  const productivityLoss = toRange(productivityBase, C.wastedMinutesPerVisitor.validated);

  // Component 6: Regulatory Exposure (threshold-gated)
  let regulatoryBase = 0;
  if (visitors >= C.regulatoryThreshold.value) {
    regulatoryBase = visitors * C.regulatoryExposureRate.value * conversionValue;
  }
  const regulatoryValidated =
    C.regulatoryExposureRate.validated && C.regulatoryThreshold.validated;
  const regulatoryExposure = toRange(regulatoryBase, regulatoryValidated);

  // Aggregate
  const components = {
    sessionDepth,
    bounceLoss,
    conversionLoss,
    reengagementLoss,
    productivityLoss,
    regulatoryExposure,
  };
  const total = sumRanges(Object.values(components));

  // Confidence: "estimate" if ANY contributing coefficient is unvalidated
  const allValidated = Object.values(C).every((c) => c.validated);
  const confidence = allValidated ? 'validated' : 'estimate';

  // Sensitivity: which component swings the total most (high - low)
  const sensitivity = Object.entries(components)
    .map(([name, r]) => ({ name, swing: r.high - r.low }))
    .sort((a, b) => b.swing - a.swing);

  // Honest narrative summary
  const fmt = (n) =>
    `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  const summary =
    confidence === 'estimate'
      ? `Estimated economic impact: ${fmt(total.base)} (range ${fmt(total.low)}–${fmt(total.high)}). ` +
        `MODELED ESTIMATE using documented initial parameters — treat the range, not the midpoint, as the result.`
      : `Economic impact: ${fmt(total.base)} (range ${fmt(total.low)}–${fmt(total.high)}).`;

  return {
    total,
    components,
    confidence,
    seasonalityApplied: seasonality,
    sensitivity,
    assumptions: C,
    summary,
  };
}