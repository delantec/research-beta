/**
 * SHARED SEVERITY MAPS
 * Deterministic level → numeric value mappings.
 * Used by both CAS and CASEdu to convert LLM qualitative findings to numbers.
 * ALL MATH IS HERE — LLMs never output numbers directly.
 */

/** Generic 3-level severity (low/moderate/high) → 0–100 */
export const SEVERITY_3 = {
  low: 20,
  moderate: 50,
  high: 80,
};

/** Generic 5-level severity → 0–100 */
export const SEVERITY_5 = {
  none: 0,
  low: 25,
  moderate: 50,
  high: 75,
  critical: 100,
};

/** Academic readiness level → 0–100 (higher = more ready) */
export const READINESS_LEVEL = {
  insufficient: 15,
  developing: 35,
  emerging: 55,
  proficient: 75,
  advanced: 92,
};

/** Competency level → 0–100 */
export const COMPETENCY_LEVEL = {
  novice: 15,
  developing: 35,
  competent: 55,
  proficient: 75,
  expert: 92,
};

/** Threshold bands for classification */
export const CLASSIFICATION_BANDS = {
  casedu: [
    { min: 85, label: 'Highly Ready', tier: 1 },
    { min: 70, label: 'Ready',        tier: 2 },
    { min: 55, label: 'Developing',   tier: 3 },
    { min: 35, label: 'At Risk',      tier: 4 },
    { min: 0,  label: 'Critical',     tier: 5 },
  ],
  cas: [
    { min: 80, label: 'Low Risk',      tier: 1 },
    { min: 60, label: 'Moderate Risk', tier: 2 },
    { min: 40, label: 'High Risk',     tier: 3 },
    { min: 0,  label: 'Severe Risk',   tier: 4 },
  ],
};