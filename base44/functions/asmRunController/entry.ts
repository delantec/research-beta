import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// ASM Scoring logic — computes sub-scores from collected signals
function computeASMScores(signals, sensitivity) {
  const s = signals || {};
  const sens = sensitivity || {};

  const amplification_weight = parseFloat(sens.amplification_weight) || 1.0;
  const volatility_weight = parseFloat(sens.volatility_weight) || 1.0;

  // Map SocialPressureInput fields to ASM scoring inputs
  const content_frequency = s.content_frequency || 0;
  const algorithmic_amplification = s.algorithmic_amplification || 0;
  const emotional_salience = s.emotional_salience || 0;
  const engagement_velocity = s.engagement_velocity || 0;
  const feedback_intensity = s.feedback_intensity || 0;

  const attention_pressure = Math.min(100, content_frequency * 0.6 +
    algorithmic_amplification * amplification_weight * 4 +
    emotional_salience * 2.5);

  const volatility = Math.min(100, engagement_velocity * volatility_weight * 6 +
    feedback_intensity * 3);

  const recovery = Math.max(0, 100 - (algorithmic_amplification * 8));
  const feedback_loop_intensity = Math.min(100, feedback_intensity * 10 + algorithmic_amplification * 5);
  const disengagement_rate = Math.min(100, (10 - (emotional_salience * 0.5)) * 5);
  const stability_index = Math.max(0, 100 - volatility * 0.5 - attention_pressure * 0.3 + recovery * 0.2);

  return {
    attention_pressure,
    volatility,
    recovery,
    feedback_loop_intensity,
    disengagement_rate,
    stability_index,
  };
}

function computeFinalScore(subScores) {
  const { attention_pressure, volatility, recovery, feedback_loop_intensity, disengagement_rate, stability_index } = subScores;
  // Higher score = better attention regulation
  const raw = (recovery * 0.25) + (stability_index * 0.25) + ((100 - attention_pressure) * 0.15) +
    ((100 - volatility) * 0.15) + ((100 - feedback_loop_intensity) * 0.1) + ((100 - disengagement_rate) * 0.1);
  return Math.max(0, Math.min(100, raw));
}

function determineDetermination(score) {
  if (score >= 70) return "Meets ASM Standards";
  if (score >= 40) return "Partially Meets ASM Standards";
  return "Does Not Meet ASM Standards";
}

function generateReport(run, subScores, finalScore, determination) {
  const dangers = [];
  const stable = [];

  if (subScores.attention_pressure > 70) dangers.push("Attention pressure exceeds safe thresholds — risk of cognitive overload.");
  if (subScores.volatility > 65) dangers.push("High engagement volatility detected — instability in attention environment.");
  if (subScores.feedback_loop_intensity > 70) dangers.push("Strong feedback loops amplifying attention load beyond sustainable levels.");
  if (subScores.disengagement_rate > 60) dangers.push("Elevated disengagement/withdrawal signals — safeguard system under strain.");
  if (subScores.recovery < 30) dangers.push("Low recovery capacity — system shows collapse patterns after overload events.");

  if (subScores.recovery >= 60) stable.push("Recovery mechanisms are active and effective post-overload.");
  if (subScores.stability_index >= 60) stable.push("Stability index within acceptable bounds — attention environment is regulated.");
  if (subScores.attention_pressure <= 40) stable.push("Attention pressure is within low-risk range.");
  if (subScores.volatility <= 35) stable.push("Engagement volatility is contained — low amplification risk.");

  if (dangers.length === 0) dangers.push("No critical danger conditions identified in this observation window.");
  if (stable.length === 0) stable.push("No significant stable conditions identified — environment requires further monitoring.");

  return {
    target_identifier: run.target_identifier,
    target_type: run.target_type,
    target_category: run.target_category,
    analysis_scope: run.analysis_scope,
    time_window: run.time_window,
    run_identifier: run.run_identifier,
    generated_at: new Date().toISOString(),
    attention_environment: `The observed attention environment for ${run.target_identifier} (${run.target_type}) shows ${
      subScores.stability_index > 60 ? "relative stability" : "notable volatility"
    } with a pressure index of ${subScores.attention_pressure.toFixed(1)}/100. Feedback loops are ${
      subScores.feedback_loop_intensity > 60 ? "intensified" : "moderate"
    } and recovery patterns are ${subScores.recovery > 50 ? "adequate" : "insufficient"}.`,
    dangers,
    stable_conditions: stable,
    final_score: finalScore,
    determination,
  };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const { action, run_id, run_data, annotation, signals: incomingSignals } = await req.json();

    // CREATE a new run
    if (action === "create") {
      const runId = run_data.run_identifier || `RUN-${Date.now()}`;
      const created = await base44.entities.ASMRun.create({
        ...run_data,
        run_identifier: runId,
        status: "IDLE",
        scorer_email: user.email,
        report_status: "not_generated",
      });
      return Response.json({ run: created });
    }

    // STATE TRANSITIONS
    const run = (await base44.entities.ASMRun.filter({ id: run_id }))[0];
    if (!run) return Response.json({ error: "Run not found" }, { status: 404 });

    if (action === "start" || action === "resume") {
      // Signals must be provided by the scorer at the time of the run request.
      // No synthetic or randomly generated data — CAS point-in-time evaluation only.
      const signals = incomingSignals || (run.collected_signals ? JSON.parse(run.collected_signals) : {});

      const sensitivity = {};
      if (run.sensitivity_parameters) {
        run.sensitivity_parameters.split(",").forEach((p) => {
          const [k, v] = p.trim().split("=");
          if (k && v) sensitivity[k.trim()] = v.trim();
        });
      }

      const updated = await base44.entities.ASMRun.update(run.id, {
        status: "ACTIVE",
        started_at: run.started_at || new Date().toISOString(),
        collected_signals: JSON.stringify(signals),
        asm_scores: JSON.stringify(computeASMScores(signals, sensitivity)),
      });
      return Response.json({ run: updated });
    }

    if (action === "pause") {
      const updated = await base44.entities.ASMRun.update(run.id, {
        status: "PAUSED",
        paused_at: new Date().toISOString(),
      });
      return Response.json({ run: updated });
    }

    if (action === "terminate") {
      const signals = run.collected_signals ? JSON.parse(run.collected_signals) : {};
      const sensitivity = {};
      if (run.sensitivity_parameters) {
        run.sensitivity_parameters.split(",").forEach((p) => {
          const [k, v] = p.trim().split("=");
          if (k && v) sensitivity[k.trim()] = v.trim();
        });
      }
      const subScores = computeASMScores(signals, sensitivity);
      const finalScore = computeFinalScore(subScores);
      const determination = determineDetermination(finalScore);
      const report = generateReport(run, subScores, finalScore, determination);

      const updated = await base44.entities.ASMRun.update(run.id, {
        status: "TERMINATED",
        terminated_at: new Date().toISOString(),
        asm_scores: JSON.stringify(subScores),
        final_asm_score: finalScore,
        asm_determination: determination,
        report_data: JSON.stringify(report),
        report_status: "review_pending",
      });
      return Response.json({ run: updated });
    }

    if (action === "annotate") {
      const updated = await base44.entities.ASMRun.update(run.id, {
        scorer_annotations: annotation,
      });
      return Response.json({ run: updated });
    }

    if (action === "validate") {
      const updated = await base44.entities.ASMRun.update(run.id, {
        report_status: "complete",
      });
      return Response.json({ run: updated });
    }

    if (action === "reject") {
      const updated = await base44.entities.ASMRun.update(run.id, {
        report_status: "rejected",
        status: "IDLE",
      });
      return Response.json({ run: updated });
    }

    if (action === "share") {
      if (run.report_status !== "complete") {
        return Response.json({ error: "Only COMPLETE reports may be shared." }, { status: 400 });
      }
      const updated = await base44.entities.ASMRun.update(run.id, { is_shared: true });
      return Response.json({ run: updated });
    }

    return Response.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});