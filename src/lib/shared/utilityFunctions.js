/**
 * SHARED UTILITY FUNCTIONS
 * Used by both CAS and CASEdu scoring engines.
 * Pure deterministic math — no LLM, no side effects.
 */

/** Clamp a value between min and max */
export function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

/** Round to N decimal places */
export function round(value, decimals = 2) {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/** Weighted average of { value, weight } pairs */
export function weightedAverage(items) {
  const totalWeight = items.reduce((sum, i) => sum + i.weight, 0);
  if (totalWeight === 0) return 0;
  const weightedSum = items.reduce((sum, i) => sum + i.value * i.weight, 0);
  return weightedSum / totalWeight;
}

/** Normalize a raw score from [inMin, inMax] to [outMin, outMax] */
export function normalize(value, inMin, inMax, outMin = 0, outMax = 100) {
  if (inMax === inMin) return outMin;
  return clamp(((value - inMin) / (inMax - inMin)) * (outMax - outMin) + outMin, outMin, outMax);
}

/** Map a qualitative level string to a numeric midpoint value */
export function levelToNumeric(level, map) {
  return map[level?.toLowerCase()] ?? map.moderate ?? 50;
}

/** Check if all required keys exist and are finite numbers in an object */
export function validateScores(scores, requiredKeys) {
  return requiredKeys.every(k => k in scores && Number.isFinite(scores[k]));
}

/** Safe JSON parse with fallback */
export function safeParse(str, fallback = null) {
  try {
    return typeof str === 'string' ? JSON.parse(str) : str ?? fallback;
  } catch {
    return fallback;
  }
}