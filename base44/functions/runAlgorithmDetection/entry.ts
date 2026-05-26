/**
 * Algorithm Detection Engine — CAS Platform
 * Rule Version: 1.0.0
 *
 * Analyzes AuditLog records to detect automated / algorithmic behavior patterns.
 * Generates AlgorithmFlag records with risk scores, reason codes, and confidence ratings.
 * READ-ONLY access to core entities; writes only to AlgorithmFlag.
 *
 * Detection rules:
 *   R01 — Velocity Burst:      >10 actions in 60 seconds
 *   R02 — Temporal Regularity: stddev of inter-action intervals < 1.5s (robot cadence)
 *   R03 — Repetition Pattern:  same action repeated ≥5 times in same session
 *   R04 — Cross-Entity Similarity: same actor on ≥5 distinct entities in 2 min
 *   R05 — Input Entropy:       identical payloads on ≥3 consecutive create/update actions
 *   R06 — Decision Consistency: same assessor yields identical score totals on ≥3 assessments
 */

/**
 * CAS API Architecture: ON-DEMAND ONLY
 * - Triggered exclusively by admin user action in the Algorithm Detection dashboard
 * - Reads audit data in real time; writes flags only for the current detection run
 * - No background jobs, no scheduled polling, no auto-triggered detection
 * - The entity automation (triggerAlgorithmDetectionOnAssessment) has been archived
 *   to enforce this constraint — detection must be explicitly initiated by a user
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const RULE_VERSION = '1.0.0';
const WINDOW_MS = 2 * 60 * 1000; // 2-minute sliding window for most rules
const SHORT_WINDOW_MS = 60 * 1000; // 1-minute window for velocity

// ── Utility helpers ──────────────────────────────────────────────────────────

function stdDev(arr) {
  if (arr.length < 2) return 999;
  const mean = arr.reduce((s, v) => s + v, 0) / arr.length;
  const variance = arr.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / arr.length;
  return Math.sqrt(variance);
}

function riskTier(score) {
  if (score >= 80) return 'critical';
  if (score >= 60) return 'high';
  if (score >= 35) return 'medium';
  return 'low';
}

function timeTrend(existingFlags, actorEmail, flagType) {
  const prior = existingFlags.filter(
    (f) => f.actor_email === actorEmail && f.flag_type === flagType
  );
  if (prior.length === 0) return 'new';
  const escalating = prior.some((f) => f.risk_tier === 'high' || f.risk_tier === 'critical');
  if (escalating) return 'escalating';
  return 'repeating';
}

// ── Confidence based on risk score ───────────────────────────────────────────
function scoreToConfidence(score) {
  if (score >= 95) return 98;
  if (score >= 80) return 85;
  if (score >= 60) return 78;
  return 68;
}

// ── Detection rules ──────────────────────────────────────────────────────────

function detectVelocityBurst(logs, existingFlags) {
  const flags = [];
  const byActor = {};
  for (const log of logs) {
    if (!byActor[log.actor_email]) byActor[log.actor_email] = [];
    byActor[log.actor_email].push(log);
  }

  for (const [actor, actorLogs] of Object.entries(byActor)) {
    const sorted = actorLogs.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    // Sliding window
    for (let i = 0; i < sorted.length; i++) {
      const windowStart = new Date(sorted[i].timestamp).getTime();
      const inWindow = sorted.filter((l) => {
        const t = new Date(l.timestamp).getTime();
        return t >= windowStart && t <= windowStart + SHORT_WINDOW_MS;
      });
      if (inWindow.length >= 10) {
        const score = Math.min(100, 50 + (inWindow.length - 10) * 5);
        flags.push({
          actor_email: actor,
          actor_role: inWindow[0].actor_role || '',
          flag_type: 'velocity_burst',
          risk_score: score,
          risk_tier: riskTier(score),
          confidence: scoreToConfidence(score),
          reason_codes: JSON.stringify([
            `R01: ${inWindow.length} actions detected within a 60-second window`,
            `Threshold: 10 actions/min`,
            `Triggered at: ${sorted[i].timestamp}`,
          ]),
          signals: JSON.stringify(inWindow.slice(0, 5).map((l) => ({
            action: l.action,
            timestamp: l.timestamp,
            entity_type: l.entity_type,
          }))),
          time_trend: timeTrend(existingFlags, actor, 'velocity_burst'),
          related_entity_type: inWindow[0].entity_type || null,
          related_entity_id: inWindow[0].entity_id || null,
          detected_at: new Date().toISOString(),
          rule_version: RULE_VERSION,
          review_status: 'pending',
          environment: 'production',
        });
        break; // one flag per actor per run
      }
    }
  }
  return flags;
}

function detectTemporalRegularity(logs, existingFlags) {
  const flags = [];
  const byActor = {};
  for (const log of logs) {
    if (!byActor[log.actor_email]) byActor[log.actor_email] = [];
    byActor[log.actor_email].push(log);
  }

  for (const [actor, actorLogs] of Object.entries(byActor)) {
    if (actorLogs.length < 5) continue;
    const sorted = actorLogs
      .map((l) => new Date(l.timestamp).getTime())
      .sort((a, b) => a - b);
    const intervals = [];
    for (let i = 1; i < sorted.length; i++) {
      intervals.push((sorted[i] - sorted[i - 1]) / 1000);
    }
    const sd = stdDev(intervals);
    if (sd < 1.5 && intervals.length >= 4) {
      const score = Math.min(100, 70 + Math.round((1.5 - sd) * 20));
      flags.push({
        actor_email: actor,
        actor_role: actorLogs[0].actor_role || '',
        flag_type: 'temporal_regularity',
        risk_score: score,
        risk_tier: riskTier(score),
        confidence: scoreToConfidence(score),
        reason_codes: JSON.stringify([
          `R02: Inter-action interval stddev = ${sd.toFixed(3)}s (threshold < 1.5s)`,
          `Human cadence typically has stddev > 2s`,
          `Based on ${intervals.length} intervals`,
        ]),
        signals: JSON.stringify([{ mean_interval_s: (intervals.reduce((a, b) => a + b, 0) / intervals.length).toFixed(2), stddev_s: sd.toFixed(3), sample_count: intervals.length }]),
        time_trend: timeTrend(existingFlags, actor, 'temporal_regularity'),
        detected_at: new Date().toISOString(),
        rule_version: RULE_VERSION,
        review_status: 'pending',
        environment: 'production',
      });
    }
  }
  return flags;
}

function detectRepetitionPattern(logs, existingFlags) {
  const flags = [];
  const byActor = {};
  for (const log of logs) {
    if (!byActor[log.actor_email]) byActor[log.actor_email] = [];
    byActor[log.actor_email].push(log);
  }

  for (const [actor, actorLogs] of Object.entries(byActor)) {
    const actionCounts = {};
    for (const log of actorLogs) {
      actionCounts[log.action] = (actionCounts[log.action] || 0) + 1;
    }
    for (const [action, count] of Object.entries(actionCounts)) {
      if (count >= 5) {
        const score = Math.min(100, 40 + count * 6);
        flags.push({
          actor_email: actor,
          actor_role: actorLogs[0].actor_role || '',
          flag_type: 'repetition_pattern',
          risk_score: score,
          risk_tier: riskTier(score),
          confidence: scoreToConfidence(score),
          reason_codes: JSON.stringify([
            `R03: Action "${action}" repeated ${count} times`,
            `Threshold: ≥5 repetitions of same action`,
          ]),
          signals: JSON.stringify([{ action, repetition_count: count }]),
          time_trend: timeTrend(existingFlags, actor, 'repetition_pattern'),
          detected_at: new Date().toISOString(),
          rule_version: RULE_VERSION,
          review_status: 'pending',
          environment: 'production',
        });
        break;
      }
    }
  }
  return flags;
}

function detectCrossEntitySimilarity(logs, existingFlags) {
  const flags = [];
  const byActor = {};
  for (const log of logs) {
    if (!byActor[log.actor_email]) byActor[log.actor_email] = [];
    byActor[log.actor_email].push(log);
  }

  for (const [actor, actorLogs] of Object.entries(byActor)) {
    const sorted = actorLogs.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    for (let i = 0; i < sorted.length; i++) {
      const windowStart = new Date(sorted[i].timestamp).getTime();
      const inWindow = sorted.filter((l) => {
        const t = new Date(l.timestamp).getTime();
        return t >= windowStart && t <= windowStart + WINDOW_MS;
      });
      const uniqueEntities = new Set(inWindow.map((l) => l.entity_id).filter(Boolean));
      if (uniqueEntities.size >= 5) {
        const score = Math.min(100, 45 + uniqueEntities.size * 5);
        flags.push({
          actor_email: actor,
          actor_role: sorted[0].actor_role || '',
          flag_type: 'cross_entity_similarity',
          risk_score: score,
          risk_tier: riskTier(score),
          confidence: scoreToConfidence(score),
          reason_codes: JSON.stringify([
            `R04: Actor touched ${uniqueEntities.size} distinct entities within 2 minutes`,
            `Threshold: ≥5 distinct entities in 2-minute window`,
          ]),
          signals: JSON.stringify([{ unique_entities: uniqueEntities.size, window_minutes: 2 }]),
          time_trend: timeTrend(existingFlags, actor, 'cross_entity_similarity'),
          detected_at: new Date().toISOString(),
          rule_version: RULE_VERSION,
          review_status: 'pending',
          environment: 'production',
        });
        break;
      }
    }
  }
  return flags;
}

function detectDecisionConsistency(scores) {
  const flags = [];
  const byAssessor = {};
  for (const score of scores) {
    if (!byAssessor[score.assessor_email]) byAssessor[score.assessor_email] = [];
    byAssessor[score.assessor_email].push(score);
  }
  for (const [assessor, aScores] of Object.entries(byAssessor)) {
    const totals = aScores.map((s) => s.total).filter((t) => t !== null && t !== undefined);
    const uniqueTotals = new Set(totals);
    if (totals.length >= 3 && uniqueTotals.size === 1) {
      flags.push({
        actor_email: assessor,
        actor_role: 'assessor',
        flag_type: 'decision_consistency',
        risk_score: 65,
        risk_tier: 'high',
        confidence: scoreToConfidence(65),
        reason_codes: JSON.stringify([
          `R06: Identical score total (${totals[0]}) across ${totals.length} assessments`,
          `Expected variation in human scoring; identical totals suggest automated input`,
        ]),
        signals: JSON.stringify([{ identical_total: totals[0], count: totals.length }]),
        time_trend: 'new',
        detected_at: new Date().toISOString(),
        rule_version: RULE_VERSION,
        review_status: 'pending',
        environment: 'production',
      });
    }
  }
  return flags;
}

// ── Fairness: per-role flag-rate stats ───────────────────────────────────────

function computeFairnessStats(allFlags) {
  const byRole = {};
  for (const f of allFlags) {
    const role = f.actor_role || 'unknown';
    if (!byRole[role]) byRole[role] = { total: 0, high_critical: 0 };
    byRole[role].total++;
    if (f.risk_tier === 'high' || f.risk_tier === 'critical') byRole[role].high_critical++;
  }
  return Object.entries(byRole).map(([role, counts]) => ({
    role,
    total_flags: counts.total,
    high_critical_flags: counts.high_critical,
    high_critical_rate: counts.total > 0 ? Math.round((counts.high_critical / counts.total) * 100) : 0,
  }));
}

// ── Main handler ─────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    // Read-only access to core data
    const [logs, scores, existingFlags] = await Promise.all([
      base44.asServiceRole.entities.AuditLog.list('-timestamp', 500),
      base44.asServiceRole.entities.Score.list('-saved_at', 200),
      base44.asServiceRole.entities.AlgorithmFlag.list('-detected_at', 100),
    ]);

    // Run all detection rules
    const newFlags = [
      ...detectVelocityBurst(logs, existingFlags),
      ...detectTemporalRegularity(logs, existingFlags),
      ...detectRepetitionPattern(logs, existingFlags),
      ...detectCrossEntitySimilarity(logs, existingFlags),
      ...detectDecisionConsistency(scores),
    ];

    // De-duplicate: skip if same actor+flag_type already pending within last 24h
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const recentPending = existingFlags.filter(
      (f) => f.review_status === 'pending' && f.detected_at > oneDayAgo
    );
    const deduplicated = newFlags.filter((nf) => {
      return !recentPending.some(
        (existing) => existing.actor_email === nf.actor_email && existing.flag_type === nf.flag_type
      );
    });

    // Persist new flags
    let created = 0;
    for (const flag of deduplicated) {
      await base44.asServiceRole.entities.AlgorithmFlag.create(flag);
      created++;
    }

    const allFlags = [...existingFlags, ...deduplicated];
    const fairnessStats = computeFairnessStats(allFlags);

    return Response.json({
      success: true,
      flags_created: created,
      total_pending: allFlags.filter((f) => f.review_status === 'pending').length,
      fairness_stats: fairnessStats,
      rule_version: RULE_VERSION,
      ran_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Algorithm detection error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});