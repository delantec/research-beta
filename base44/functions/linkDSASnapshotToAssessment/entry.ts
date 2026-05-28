import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { assessmentId = 'ID-1', platform = 'X' } = body;

    // Fetch the newest DSA Risk Snapshot for the specified platform
    const snapshots = await base44.asServiceRole.entities.DSARiskSnapshot.filter(
      { platform },
      '-timestamp',
      1
    );

    if (!snapshots || snapshots.length === 0) {
      return Response.json({ error: `No DSA Risk Snapshot found for platform ${platform}` }, { status: 404 });
    }

    const newestSnapshot = snapshots[0];

    // Update the assessment with the snapshot data
    const assessment = await base44.entities.Assessment.update(assessmentId, {
      algorithm_detection_report: JSON.stringify({
        dsa_snapshot_id: newestSnapshot.id,
        platform: newestSnapshot.platform,
        timestamp: newestSnapshot.timestamp,
        total_risk_score: newestSnapshot.total_risk_score,
        risk_classification: newestSnapshot.risk_classification,
        full_snapshot: newestSnapshot
      })
    });

    return Response.json({
      success: true,
      assessment_id: assessmentId,
      snapshot_id: newestSnapshot.id,
      platform: newestSnapshot.platform,
      linked_at: new Date().toISOString()
    });
  } catch (error) {
    console.error('[linkDSASnapshotToAssessment] error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});