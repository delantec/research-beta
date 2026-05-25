/**
 * Human-in-the-loop review handler for AlgorithmFlag records.
 * Allows admin reviewers to confirm, dismiss, or escalate flags.
 * Records reviewer identity, timestamp, and reason on every action.
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const { flagId, action, comment, override_reason } = await req.json();

    const allowed = ['confirmed', 'dismissed', 'escalated', 'under_review'];
    if (!allowed.includes(action)) {
      return Response.json({ error: `Invalid action. Must be one of: ${allowed.join(', ')}` }, { status: 400 });
    }

    if ((action === 'dismissed') && !override_reason) {
      return Response.json({ error: 'override_reason is required when dismissing a flag' }, { status: 400 });
    }

    await base44.asServiceRole.entities.AlgorithmFlag.update(flagId, {
      review_status: action,
      reviewer_email: user.email,
      reviewer_comment: comment || null,
      override_reason: override_reason || null,
      reviewed_at: new Date().toISOString(),
    });

    // Log the review action in the audit trail
    await base44.asServiceRole.entities.AuditLog.create({
      actor_email: user.email,
      actor_role: user.role,
      action: `algorithm_flag_${action}`,
      entity_type: 'AlgorithmFlag',
      entity_id: flagId,
      details: JSON.stringify({ action, comment, override_reason }),
      timestamp: new Date().toISOString(),
    });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});