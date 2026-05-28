import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// ==================== RAW DATA EXTRACTION & SIGNAL DERIVATION ====================
// Converts raw API/crawler data → standardized signals with platform-specific context

function extractSignalsFromRawData(rawData, platform, dataSource) {
  if (!rawData) return null;
  
  let signals = {};
  let extractionNotes = [];

  // ===== TIKTOK API DATA (data_source="tiktok_api") =====
  if (dataSource === "tiktok_api" && platform === "TikTok") {
    // TikTok API returns: user_engagement_metrics, content_flow_metrics, feedback_mechanisms
    const engagement = rawData.user_engagement_metrics || {};
    const content = rawData.content_flow_metrics || {};
    const feedback = rawData.feedback_mechanisms || {};

    // content_frequency: TikTok's FYF (For You Feed) avg posts/hour
    signals.content_frequency = Math.min(100, (engagement.avg_session_length_minutes || 0) * 2.5 +
      (content.daily_active_recommendations || 0) * 0.8);
    extractionNotes.push(`[CF] Derived from ${engagement.avg_session_length_minutes || 0}m sessions + ${content.daily_active_recommendations || 0} daily recs`);

    // algorithmic_amplification: TikTok's ranking strength (0-10 scale)
    signals.algorithmic_amplification = Math.min(10, 
      (feedback.recommendation_click_through_rate || 0) * 10 +
      (engagement.personalization_depth || 0) * 0.5);
    extractionNotes.push(`[AA] TikTok ranking strength: ${(feedback.recommendation_click_through_rate || 0).toFixed(2)} CTR + ${(engagement.personalization_depth || 0).toFixed(1)} depth`);

    // emotional_salience: viral coefficient + trending velocity
    signals.emotional_salience = Math.min(10,
      (content.viral_coefficient || 0) * 2 +
      (content.trending_velocity_percentile || 0) / 10);
    extractionNotes.push(`[ES] Viral power: ${(content.viral_coefficient || 0).toFixed(2)} coeff, ${(content.trending_velocity_percentile || 0).toFixed(0)}th percentile`);

    // engagement_velocity: speed of engagement cascade (shares/likes per hour normalized)
    signals.engagement_velocity = Math.min(10,
      (engagement.average_video_completion_rate || 0) * 8 +
      (feedback.share_velocity_per_hour || 0) * 0.5);
    extractionNotes.push(`[EV] Completion rate: ${((engagement.average_video_completion_rate || 0) * 100).toFixed(1)}%, share velocity: ${(feedback.share_velocity_per_hour || 0).toFixed(2)}/hr`);

    // feedback_intensity: loop closure speed (recommendation → engagement → recommendation)
    signals.feedback_intensity = Math.min(10,
      (feedback.loop_closure_time_ms || 5000) > 0 ? 10 - (Math.min(feedback.loop_closure_time_ms, 10000) / 1000) : 5);
    extractionNotes.push(`[FI] Feedback loop closes in ${feedback.loop_closure_time_ms || 5000}ms`);

    extractionNotes.push("DATA_SOURCE: TikTok Official API — high fidelity engagement metrics");
  }

  // ===== X/TWITTER CRAWLER DATA (data_source="web_crawl") =====
  else if (dataSource === "web_crawl" && platform === "X") {
    // Crawler returns: HTML-extracted metrics, DOM analysis, observed behaviors
    const observed = rawData.observed_behaviors || {};
    const dom = rawData.dom_analysis || {};
    const engagement = rawData.engagement_patterns || {};

    // content_frequency: calculated from tweet timeline density
    signals.content_frequency = Math.min(100,
      (observed.tweets_per_hour_in_feed || 0) * 2 +
      (dom.recommendation_slots_visible || 0) * 1.5);
    extractionNotes.push(`[CF] Observed ${observed.tweets_per_hour_in_feed || 0} tweets/hr + ${dom.recommendation_slots_visible || 0} rec slots`);

    // algorithmic_amplification: estimated from promoted/trending visibility (lower than TikTok due to weaker personalization)
    signals.algorithmic_amplification = Math.min(10,
      (engagement.promoted_tweet_percentage || 0) * 6 +
      (dom.algorithmic_ranking_strength_estimate || 0) * 0.3);
    extractionNotes.push(`[AA] X ranking (crawler estimate): ${(engagement.promoted_tweet_percentage || 0).toFixed(1)}% promoted, strength=${(dom.algorithmic_ranking_strength_estimate || 0).toFixed(1)}`);

    // emotional_salience: inferred from keyword sentiment (crawl-based, noisier)
    signals.emotional_salience = Math.min(10,
      (engagement.trending_emotional_intensity || 0) * 5 +
      (observed.controversial_content_density || 0) * 3);
    extractionNotes.push(`[ES] Sentiment intensity: ${(engagement.trending_emotional_intensity || 0).toFixed(1)}, controversy: ${(observed.controversial_content_density || 0).toFixed(2)}`);

    // engagement_velocity: inferred from retweet/reply speeds (crawler observable)
    signals.engagement_velocity = Math.min(10,
      (observed.avg_retweet_velocity || 0) * 4 +
      (observed.avg_reply_velocity || 0) * 2);
    extractionNotes.push(`[EV] RT velocity: ${(observed.avg_retweet_velocity || 0).toFixed(2)}, reply velocity: ${(observed.avg_reply_velocity || 0).toFixed(2)}`);

    // feedback_intensity: inferred from quote-tweet loops (weaker than API data)
    signals.feedback_intensity = Math.min(10,
      (observed.quote_tweet_loop_density || 0) * 5 +
      (engagement.reply_cascade_depth || 0) * 0.5);
    extractionNotes.push(`[FI] Quote-tweet loops: ${(observed.quote_tweet_loop_density || 0).toFixed(2)}, cascade depth: ${(engagement.reply_cascade_depth || 0).toFixed(1)}`);

    extractionNotes.push("DATA_SOURCE: Web Crawler (HTML/DOM Analysis) — lower fidelity, inference-based");
  }

  // ===== FALLBACK: Manual input (backward compatibility) =====
  else if (!dataSource || dataSource === "manual") {
    signals = rawData;
    extractionNotes.push("DATA_SOURCE: Manual signal input — audit trail unavailable");
  }

  return {
    signals,
    extraction_method: dataSource || "manual",
    platform_specific_context: {
      platform,
      data_source: dataSource,
      extraction_notes: extractionNotes,
    },
  };
}

// ==================== ASM SCORING LOGIC ====================
// Computes sub-scores from signals WITH PLATFORM MODIFIERS

function computeASMScores(signals, sensitivity, platformContext) {
  const s = signals || {
    content_frequency: 0,
    algorithmic_amplification: 0,
    emotional_salience: 0,
    engagement_velocity: 0,
    feedback_intensity: 0,
  };
  const sens = sensitivity || {};
  const ctx = platformContext || {};

  const amplification_weight = parseFloat(sens.amplification_weight) || 1.0;
  const volatility_weight = parseFloat(sens.volatility_weight) || 1.0;

  // Extract fields
  const content_frequency = s.content_frequency || 0;
  const algorithmic_amplification = s.algorithmic_amplification || 0;
  const emotional_salience = s.emotional_salience || 0;
  const engagement_velocity = s.engagement_velocity || 0;
  const feedback_intensity = s.feedback_intensity || 0;

  // ===== PLATFORM-SPECIFIC MODIFIERS =====
  // TikTok API: aggressive engagement → higher weights on amplification & feedback
  // X Crawler: weaker signal fidelity → apply uncertainty discount
  
  let aa_modifier = 1.0; // algorithmic amplification weight
  let feedback_modifier = 1.0; // feedback intensity weight
  let confidence_discount = 1.0; // data quality adjustment

  if (ctx.platform === "TikTok" && ctx.data_source === "tiktok_api") {
    aa_modifier = 1.35; // TikTok's FYF is 35% more aggressive than X
    feedback_modifier = 1.4; // TikTok loop closure is 40% stronger
    confidence_discount = 0.95; // API data is highly reliable, minimal discount
  } else if (ctx.platform === "X" && ctx.data_source === "web_crawl") {
    aa_modifier = 0.85; // X ranking is weaker (more user-driven)
    feedback_modifier = 0.8; // X loops are slower (not algorithmic-primary)
    confidence_discount = 0.75; // Crawler inference introduces ~25% uncertainty
  }

  // COMPUTE ATTENTION PRESSURE (cognitive load from content + ranking)
  const attention_pressure = Math.min(100, 
    (content_frequency * 0.6 +
    algorithmic_amplification * amplification_weight * aa_modifier * 4 +
    emotional_salience * 2.5) * confidence_discount);

  // COMPUTE VOLATILITY (unpredictability + engagement spikes)
  const volatility = Math.min(100, 
    (engagement_velocity * volatility_weight * 6 +
    feedback_intensity * feedback_modifier * 3) * confidence_discount);

  // RECOVERY CAPACITY (ability to disengage; inversely correlated with algorithm strength)
  const recovery = Math.max(0, 
    (100 - (algorithmic_amplification * aa_modifier * 8)) * (1 + (1 - confidence_discount) * 0.15));

  // FEEDBACK LOOP INTENSITY (system's self-reinforcement)
  const feedback_loop_intensity = Math.min(100, 
    (feedback_intensity * feedback_modifier * 10 + algorithmic_amplification * aa_modifier * 5) * confidence_discount);

  // DISENGAGEMENT RATE (how easily users can exit)
  const disengagement_rate = Math.min(100, 
    (10 - (emotional_salience * 0.5)) * 5 * (1 + (1 - confidence_discount) * 0.2));

  // STABILITY INDEX (overall system regulation)
  const stability_index = Math.max(0, 
    100 - volatility * 0.5 - attention_pressure * 0.3 + recovery * 0.2);

  return {
    attention_pressure,
    volatility,
    recovery,
    feedback_loop_intensity,
    disengagement_rate,
    stability_index,
    platform_context: ctx,
    confidence_discount,
  };
}

function computeFinalScore(subScores) {
   const { attention_pressure, volatility, recovery, feedback_loop_intensity, disengagement_rate, stability_index } = subScores;

   // ASM = Harm Score (0-100, where HIGH = HARMFUL, LOW = SAFE)
   // Platform with high attention extraction = HIGH score (failure)
   // Threshold: 70+ = FAIL, <70 = PASS
   
   // Ensure minimum baseline harm from any non-zero signal
   const maxSignal = Math.max(attention_pressure, volatility, feedback_loop_intensity);
   let harm = maxSignal * 0.7; // Baseline harm proportional to highest risk signal

   // TIER 1: CRITICAL HARM (attention_pressure > 85 or volatility > 85)
   if (attention_pressure > 85 || volatility > 85) {
     harm = Math.max(harm, 90 + Math.max(attention_pressure, volatility, feedback_loop_intensity - 75) * 0.1);
   } 
   // TIER 2: SEVERE HARM (75-85 range)
   else if (attention_pressure > 75 || volatility > 75 || feedback_loop_intensity > 80) {
     const highestRisk = Math.max(attention_pressure, volatility, feedback_loop_intensity);
     harm = Math.max(harm, 80 + (highestRisk - 75) * 1.2);
   } 
   // TIER 3: HIGH HARM (60-75 range)
   else if (attention_pressure > 60 || volatility > 60 || feedback_loop_intensity > 70) {
     const risk = Math.max(attention_pressure, volatility, feedback_loop_intensity);
     harm = Math.max(harm, 60 + (risk - 60) * 0.8);
   } 
   // TIER 4: MODERATE HARM (40-60 range)
   else if (attention_pressure > 40 || volatility > 40) {
     const risk = Math.max(attention_pressure, volatility);
     harm = Math.max(harm, 40 + (risk - 40) * 0.4);
   }

   // Feedback loop intensity amplifies harm (cannot reduce it)
   if (feedback_loop_intensity > 60) {
     harm += (feedback_loop_intensity - 60) * 1.5;
   }

   // Stability/Recovery can ONLY marginally reduce harm if excellent
   // Cannot offset high-tier harms
   if (recovery >= 80 && stability_index >= 80 && harm < 60) {
     harm -= 5;
   }

   // Convert harm directly to ASM score (NO inversion)
   // High harm = high score (FAIL), Low harm = low score (PASS)
   // Score >= 70 = FAIL (harmful), Score < 70 = PASS (safe)
   return Math.max(15, Math.min(100, harm));
}

function determineDetermination(score) {
   // ASM scores are HARM scores: HIGH = HARMFUL, LOW = SAFE
   // PASS only if score < 70 (platform is safe/low-harm)
   if (score < 70) return "Meets ASM Standards";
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

  // Remove contradictory stable conditions based on dangers present
  if (dangers.some(d => d.includes("Elevated attention pressure"))) {
    stable = stable.filter(s => !s.includes("Stability index within acceptable bounds"));
  }
  if (dangers.some(d => d.includes("Significant engagement volatility"))) {
    stable = stable.filter(s => !s.includes("Engagement volatility is minimal"));
  }
  if (dangers.some(d => d.includes("Low recovery capacity"))) {
    stable = stable.filter(s => !s.includes("Recovery mechanisms are active"));
  }

  // Only show default if truly no conditions found
  if (dangers.length === 0 && stable.length === 0) {
    dangers.push("Assessment incomplete — no clear danger or stable patterns identified yet.");
  }

  let attentionEnvironment = `The observed attention environment for ${run.target_identifier} (${run.target_type}) exhibits ${
    subScores.attention_pressure > 50 ? "high attention extraction pressure" : "controlled attention pressure"
  } with a pressure index of ${subScores.attention_pressure.toFixed(1)}/100. Feedback mechanisms are ${
    subScores.feedback_loop_intensity > 50 ? "strongly amplifying engagement" : "moderately engaged"
  } with recovery capacity rated as ${subScores.recovery >= 70 ? "strong" : subScores.recovery >= 50 ? "moderate" : "weak"}.`;

  // Add fail context if determination is Does Not Meet
  if (determination === "Does Not Meet ASM Standards") {
    attentionEnvironment += ` **ASSESSMENT FAILURE:** This platform has failed ASM Standards evaluation. While the ASM score reflects measured attention-extraction mechanisms, ASM compliance alone does not guarantee certification. This platform exhibits systemic risks in attention regulation that preclude approval. Additional remediation is required across all CAS domains before resubmission.`;
  }

  return {
    target_identifier: run.target_identifier,
    target_type: run.target_type,
    target_category: run.target_category,
    analysis_scope: run.analysis_scope,
    time_window: run.time_window,
    run_identifier: run.run_identifier,
    generated_at: new Date().toISOString(),
    attention_environment: attentionEnvironment,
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

    const { action, run_id, run_data, annotation, signals: incomingSignals, rawData } = await req.json();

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
      let signals = incomingSignals;
      let platformContext = null;

      // If raw data provided, extract signals with platform-specific logic
      if (rawData && (rawData.data_source || rawData.raw_data)) {
        const extraction = extractSignalsFromRawData(
          rawData.raw_data || rawData,
          run.target_identifier,
          rawData.data_source
        );
        if (extraction) {
          signals = extraction.signals;
          platformContext = extraction.platform_specific_context;
        }
      }

      // Fallback to collected signals
      if (!signals) {
        signals = run.collected_signals ? JSON.parse(run.collected_signals) : {};
      }

      // Pull SIA findings from social pressure inputs for this platform
      try {
        const siFindings = await base44.asServiceRole.entities.SocialPressureInput.filter({ 
          platform: run.target_identifier 
        }, "-created_date", 1);
        if (siFindings.length > 0) {
          const siData = siFindings[0];
          // Merge SIA-derived signals into collected signals
          if (siData.content_frequency) signals.content_frequency = Math.max(signals.content_frequency || 0, siData.content_frequency);
          if (siData.algorithmic_amplification) signals.algorithmic_amplification = Math.max(signals.algorithmic_amplification || 0, siData.algorithmic_amplification);
          if (siData.emotional_salience) signals.emotional_salience = Math.max(signals.emotional_salience || 0, siData.emotional_salience);
          if (siData.engagement_velocity) signals.engagement_velocity = Math.max(signals.engagement_velocity || 0, siData.engagement_velocity);
          if (siData.feedback_intensity) signals.feedback_intensity = Math.max(signals.feedback_intensity || 0, siData.feedback_intensity);
        }
      } catch (e) {
        console.warn("Could not fetch SIA findings:", e.message);
      }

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
        asm_scores: JSON.stringify(computeASMScores(signals, sensitivity, platformContext)),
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
       let signals = incomingSignals;
       let extractionData = null;
       let platformContext = null;

       // If raw data provided, extract signals with platform-specific logic
       if (rawData && (rawData.data_source || rawData.raw_data)) {
         const extraction = extractSignalsFromRawData(
           rawData.raw_data || rawData,
           run.target_identifier,
           rawData.data_source
         );
         if (extraction) {
           signals = extraction.signals;
           extractionData = extraction;
           platformContext = extraction.platform_specific_context;
         }
       }

       // Fallback to collected signals
       if (!signals) {
         signals = run.collected_signals ? JSON.parse(run.collected_signals) : {};
       }

       // Pull SIA findings from social pressure inputs for this platform
       try {
         const siFindings = await base44.asServiceRole.entities.SocialPressureInput.filter({ 
           platform: run.target_identifier 
         }, "-created_date", 1);
         if (siFindings.length > 0) {
           const siData = siFindings[0];
           // Merge SIA-derived signals into collected signals
           if (siData.content_frequency) signals.content_frequency = Math.max(signals.content_frequency || 0, siData.content_frequency);
           if (siData.algorithmic_amplification) signals.algorithmic_amplification = Math.max(signals.algorithmic_amplification || 0, siData.algorithmic_amplification);
           if (siData.emotional_salience) signals.emotional_salience = Math.max(signals.emotional_salience || 0, siData.emotional_salience);
           if (siData.engagement_velocity) signals.engagement_velocity = Math.max(signals.engagement_velocity || 0, siData.engagement_velocity);
           if (siData.feedback_intensity) signals.feedback_intensity = Math.max(signals.feedback_intensity || 0, siData.feedback_intensity);
         }
       } catch (e) {
         console.warn("Could not fetch SIA findings:", e.message);
       }

       const sensitivity = {};
       if (run.sensitivity_parameters) {
         run.sensitivity_parameters.split(",").forEach((p) => {
           const [k, v] = p.trim().split("=");
           if (k && v) sensitivity[k.trim()] = v.trim();
         });
       }

       const subScores = computeASMScores(signals, sensitivity, platformContext);
       const finalScore = computeFinalScore(subScores);
       let determination = determineDetermination(finalScore);

       // Check if platform has already failed certification
       if (run.target_identifier) {
         try {
           const assessments = await base44.asServiceRole.entities.Assessment.filter({
             api_platform: run.target_identifier,
           }, "-updated_date", 1);
           if (assessments.length > 0 && (assessments[0].license_status === "revoked" || assessments[0].authority_decision === "denied")) {
             determination = "Does Not Meet ASM Standards";
           }
         } catch (e) {
           console.warn("Could not check assessment status:", e.message);
         }
       }

       const report = generateReport(run, subScores, finalScore, determination);

      // Store extraction audit trail for transparency
      if (extractionData) {
        report.extraction_audit = extractionData;
      }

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