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
  
  let score = 100;
  
  // CRITICAL FAILURE: Any metric in extreme danger zone (>85) is unacceptable
  if (attention_pressure > 85 || volatility > 85 || feedback_loop_intensity > 85) {
    return Math.max(0, Math.min(100, score - 85));
  }
  
  // MAJOR PENALTIES for high-risk metrics (aggressive multipliers)
  if (attention_pressure > 75) score -= (attention_pressure - 75) * 6.5;
  if (volatility > 75) score -= (volatility - 75) * 6.5;
  if (feedback_loop_intensity > 80) score -= (feedback_loop_intensity - 80) * 5.0;
  
  if (attention_pressure > 60) score -= (Math.min(attention_pressure, 75) - 60) * 4.5;
  if (volatility > 60) score -= (Math.min(volatility, 75) - 60) * 4.5;
  if (feedback_loop_intensity > 70) score -= (Math.min(feedback_loop_intensity, 80) - 70) * 3.5;
  
  // SECONDARY PENALTIES for elevated metrics
  if (attention_pressure > 50) score -= (Math.min(attention_pressure, 60) - 50) * 2.5;
  if (volatility > 50) score -= (Math.min(volatility, 60) - 50) * 2.5;
  if (feedback_loop_intensity > 50) score -= (feedback_loop_intensity - 50) * 2.0;
  
  // STRONG PENALTIES for weak recovery/stability
  if (recovery < 40) score -= (40 - recovery) * 3.5;
  if (stability_index < 40) score -= (40 - stability_index) * 3.0;
  if (recovery < 50) score -= (50 - recovery) * 2.5;
  if (stability_index < 50) score -= (50 - stability_index) * 2.0;
  
  // Minor bonus for excellent recovery/stability
  if (recovery >= 75) score += (recovery - 75) * 0.5;
  if (stability_index >= 80) score += (stability_index - 80) * 0.4;
  
  return Math.max(0, Math.min(100, score));
}

function determineDetermination(score) {
  if (score >= 70) return "Meets ASM Standards";
  if (score >= 40) return "Partially Meets ASM Standards";
  return "Does Not Meet ASM Standards";
}

function generateReport(run, subScores, finalScore, determination) {
  const dangers = [];
  const stable = [];

  if (subScores.attention_pressure > 50) dangers.push("Elevated attention pressure detected — increased risk of cognitive overload.");
  if (subScores.volatility > 50) dangers.push("Significant engagement volatility detected — instability in attention environment.");
  if (subScores.feedback_loop_intensity > 55) dangers.push("Strong feedback loops amplifying attention load beyond sustainable levels.");
  if (subScores.disengagement_rate > 45) dangers.push("Elevated disengagement/withdrawal signals — safeguard system under stress.");
  if (subScores.recovery < 50) dangers.push("Low recovery capacity — system shows difficulty recovering after overload events.");

  if (subScores.recovery >= 70) stable.push("Recovery mechanisms are active and effective post-overload.");
  if (subScores.stability_index >= 70) stable.push("Stability index within acceptable bounds — attention environment is well-regulated.");
  if (subScores.attention_pressure <= 30) stable.push("Attention pressure is within safe range.");
  if (subScores.volatility <= 25) stable.push("Engagement volatility is minimal — low amplification risk.");

  // Only show default if truly no conditions found
  if (dangers.length === 0 && stable.length === 0) {
    dangers.push("Assessment incomplete — no clear danger or stable patterns identified yet.");
  }

  return {
    target_identifier: run.target_identifier,
    target_type: run.target_type,
    target_category: run.target_category,
    analysis_scope: run.analysis_scope,
    time_window: run.time_window,
    run_identifier: run.run_identifier,
    generated_at: new Date().toISOString(),
    attention_environment: `The observed attention environment for ${run.target_identifier} (${run.target_type}) exhibits ${
      subScores.attention_pressure > 50 ? "high attention extraction pressure" : "controlled attention pressure"
    } with a pressure index of ${subScores.attention_pressure.toFixed(1)}/100. Feedback mechanisms are ${
      subScores.feedback_loop_intensity > 50 ? "strongly amplifying engagement" : "moderately engaged"
    } with recovery capacity rated as ${subScores.recovery >= 70 ? "strong" : subScores.recovery >= 50 ? "moderate" : "weak"}.`,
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
      const signals = incomingSignals || (run.collected_signals ? JSON.parse(run.collected_signals) : {});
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