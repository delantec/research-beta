import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { action, scoreId, assessmentId, formType, newScores, newTotal, newDimensionAverages, newHighestBurdenGroup, rerunReason, adminNotes } = await req.json();

    // ── ACTION: submit_rerun (assessor submits a rerun request) ──
    if (action === 'submit_rerun') {
      if (!scoreId || !rerunReason?.trim() || rerunReason.trim().length < 50) {
        return Response.json({ error: 'A detailed reason (minimum 50 characters) is required to rerun scoring.' }, { status: 400 });
      }

      const existing = await base44.asServiceRole.entities.Score.get(scoreId);
      if (!existing) return Response.json({ error: 'Score record not found.' }, { status: 404 });
      if (existing.rerun_status === 'pending_approval') {
        return Response.json({ error: 'A rerun is already pending admin approval.' }, { status: 400 });
      }

      // Snapshot the current score before overwriting
      const snapshot = JSON.stringify({
        scores: existing.scores,
        total: existing.total,
        dimension_averages: existing.dimension_averages,
        highest_burden_group: existing.highest_burden_group,
        saved_at: existing.saved_at,
      });

      await base44.asServiceRole.entities.Score.update(scoreId, {
        scores: newScores,
        total: newTotal,
        dimension_averages: newDimensionAverages ?? null,
        highest_burden_group: newHighestBurdenGroup ?? null,
        saved_at: new Date().toISOString(),
        rerun_status: 'pending_approval',
        rerun_reason: rerunReason.trim(),
        original_score_snapshot: snapshot,
        rerun_submitted_by_email: user.email,
        rerun_submitted_at: new Date().toISOString(),
        rerun_approved_by_email: null,
        rerun_approved_at: null,
        admin_rerun_notes: null,
      });

      await base44.asServiceRole.entities.AuditLog.create({
        actor_email: user.email,
        actor_role: user.role,
        action: 'submitted_score_rerun',
        entity_type: 'Score',
        entity_id: scoreId,
        details: JSON.stringify({ formType, assessmentId, rerunReason, newTotal }),
        timestamp: new Date().toISOString(),
      });

      return Response.json({ success: true, message: 'Score rerun submitted for admin approval.' });
    }

    // ── ACTION: approve_rerun / reject_rerun (admin only) ──
    if (action === 'approve_rerun' || action === 'reject_rerun') {
      if (user.role !== 'admin') {
        return Response.json({ error: 'Only admins can approve or reject score reruns.' }, { status: 403 });
      }

      const existing = await base44.asServiceRole.entities.Score.get(scoreId);
      if (!existing) return Response.json({ error: 'Score record not found.' }, { status: 404 });
      if (existing.rerun_status !== 'pending_approval') {
        return Response.json({ error: 'This score is not pending rerun approval.' }, { status: 400 });
      }

      if (action === 'approve_rerun') {
        await base44.asServiceRole.entities.Score.update(scoreId, {
          rerun_status: 'approved_rerun',
          rerun_approved_by_email: user.email,
          rerun_approved_at: new Date().toISOString(),
          admin_rerun_notes: adminNotes?.trim() || null,
        });

        // Check if all 3 forms for this assessment are now complete (no pending reruns)
        const allScores = await base44.asServiceRole.entities.Score.filter({ assessment_id: existing.assessment_id });
        const hasPending = allScores.some(s => s.rerun_status === 'pending_approval');
        const hasAEA = allScores.find(s => s.form_type === 'AEA');
        const hasAIS = allScores.find(s => s.form_type === 'AIS');
        const hasSPI = allScores.find(s => s.form_type === 'SPI');

        if (!hasPending && hasAEA && hasAIS && hasSPI) {
          const assessment = await base44.asServiceRole.entities.Assessment.get(existing.assessment_id);
          if (assessment.status === 'scoring') {
            await base44.asServiceRole.entities.Assessment.update(existing.assessment_id, {
              status: 'pending_approval',
            });
          }
        }

      } else {
        // reject: revert to original snapshot
        let revertData = {};
        try {
          revertData = JSON.parse(existing.original_score_snapshot || '{}');
        } catch (_) {}

        await base44.asServiceRole.entities.Score.update(scoreId, {
          scores: revertData.scores ?? existing.scores,
          total: revertData.total ?? existing.total,
          dimension_averages: revertData.dimension_averages ?? null,
          highest_burden_group: revertData.highest_burden_group ?? null,
          saved_at: revertData.saved_at ?? existing.saved_at,
          rerun_status: 'rejected_rerun',
          rerun_approved_by_email: user.email,
          rerun_approved_at: new Date().toISOString(),
          admin_rerun_notes: adminNotes?.trim() || null,
        });
      }

      await base44.asServiceRole.entities.AuditLog.create({
        actor_email: user.email,
        actor_role: user.role,
        action: action,
        entity_type: 'Score',
        entity_id: scoreId,
        details: JSON.stringify({ assessmentId: existing.assessment_id, adminNotes }),
        timestamp: new Date().toISOString(),
      });

      return Response.json({ success: true });
    }

    // ── ACTION: check_and_submit_to_approval (called after any score save) ──
    if (action === 'check_and_submit_to_approval') {
      const allScores = await base44.asServiceRole.entities.Score.filter({ assessment_id: assessmentId });
      const hasAEA = allScores.find(s => s.form_type === 'AEA');
      const hasAIS = allScores.find(s => s.form_type === 'AIS');
      const hasSPI = allScores.find(s => s.form_type === 'SPI');
      const hasPending = allScores.some(s => s.rerun_status === 'pending_approval');

      if (hasAEA && hasAIS && hasSPI && !hasPending) {
        const assessment = await base44.asServiceRole.entities.Assessment.get(assessmentId);
        if (assessment.status === 'scoring') {
          await base44.asServiceRole.entities.Assessment.update(assessmentId, {
            status: 'pending_approval',
          });
          return Response.json({ submitted: true });
        }
      }
      return Response.json({ submitted: false });
    }

    return Response.json({ error: 'Unknown action.' }, { status: 400 });

  } catch (error) {
    console.error('handleScoreRerun error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});