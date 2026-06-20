import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const assessment_id = body.assessment_id || body.assessmentId;
    const action = body.action || 'rerun';

    if (!assessment_id) return Response.json({ error: 'assessment_id required' }, { status: 400 });

    if (action === 'check_and_submit_to_approval') {
      const scores = await base44.asServiceRole.entities.Score.filter({ assessment_id });
      for (const score of scores) {
        if (score.form_type) {
          const existing = await base44.asServiceRole.entities.Score.get(score.id);
          if (!existing.rerun_status || existing.rerun_status === 'none') {
            await base44.asServiceRole.entities.Score.update(score.id, { rerun_status: 'none' });
          }
        }
      }
      return Response.json({ success: true, action: 'check_complete' });
    }

    const scores = await base44.asServiceRole.entities.Score.filter({ assessment_id });
    for (const score of scores) {
      await base44.functions.invoke('autoScoreAssessment', {
        assessment_id,
        form_type: score.form_type,
      });
    }

    await base44.asServiceRole.entities.AuditLog.create({
      actor_email: user.email,
      actor_role: user.role,
      action: 'score_rerun',
      entity_type: 'Assessment',
      entity_id: assessment_id,
      details: JSON.stringify({ form_types: scores.map(s => s.form_type) }),
      timestamp: new Date().toISOString(),
    });

    return Response.json({ success: true, recalculated: scores.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});