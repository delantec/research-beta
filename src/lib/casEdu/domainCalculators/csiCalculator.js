/**
 * CSI — College Success Index
 * Measures behavioral and organizational readiness for college success.
 *
 * Indicators (equal weight — simple mean):
 *   CSI1: Time Management     — ability to allocate and prioritize time effectively
 *   CSI2: Study Habits        — consistency and quality of study routines and practices
 *   CSI3: Organization        — capacity to manage materials, tasks, and deadlines
 *   CSI4: Goal Setting        — ability to define, track, and work toward academic goals
 *   CSI5: Academic Persistence — resilience and sustained effort through academic challenges
 *
 * Formula:
 *   CSI = (TimeManagement + StudyHabits + Organization + GoalSetting + AcademicPersistence) / 5
 *
 * Higher score = stronger college success readiness.
 */

import { clamp, round } from '../../shared/utilityFunctions.js';

export const CSI_INDICATORS = [
  { key: 'CSI1', label: 'Time Management',      weight: 0.20, description: 'Ability to allocate and prioritize time effectively' },
  { key: 'CSI2', label: 'Study Habits',          weight: 0.20, description: 'Consistency and quality of study routines and practices' },
  { key: 'CSI3', label: 'Organization',          weight: 0.20, description: 'Capacity to manage materials, tasks, and deadlines' },
  { key: 'CSI4', label: 'Goal Setting',          weight: 0.20, description: 'Ability to define, track, and work toward academic goals' },
  { key: 'CSI5', label: 'Academic Persistence',  weight: 0.20, description: 'Resilience and sustained effort through academic challenges' },
];

/**
 * Calculate the CSI domain score.
 * @param {object} scores - { CSI1: 0–100, CSI2: 0–100, CSI3: 0–100, CSI4: 0–100, CSI5: 0–100 }
 * @returns {{ domainScore: number, breakdown: object[] }}
 */
export function calculateCSI(scores) {
  const items = CSI_INDICATORS.map(ind => ({
    key: ind.key,
    label: ind.label,
    weight: ind.weight,
    description: ind.description,
    score: clamp(scores[ind.key] ?? 50, 0, 100),
  }));

  // Equal-weight simple mean: (CSI1 + CSI2 + CSI3 + CSI4 + CSI5) / 5
  const domainScore = round(
    items.reduce((sum, i) => sum + i.score, 0) / items.length,
    2
  );

  return { domainScore, breakdown: items };
}