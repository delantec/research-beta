import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { assessment_id, assessor_email } = await req.json();
    if (!assessment_id) {
      return Response.json({ error: 'assessment_id required' }, { status: 400 });
    }

    const assessor = assessor_email || user.email;

    const existing = await base44.asServiceRole.entities.SIARecord.filter({ assessment_id });
    const record = existing[0];

    if (record && record.status === 'complete') {
      return Response.json({ success: true, status: record.status, message: 'SIA already complete' });
    }

    const defaultSIA = {
      mode: 'A_include',
      aer_entries: '[]',
      aio_findings: '{"primary_cohort":"","triggers":[]}',
      ddio_flags: '[]',
      rsio_flags: '[]',
      hpa_entries: '[]',
      tre_fixes: '[]',
      status: 'in_progress',
    };

    if (record) {
      await base44.asServiceRole.entities.SIARecord.update(record.id, {
        ...defaultSIA,
        assessor_email: assessor,
        status: 'in_progress',
      });
    } else {
      await base44.asServiceRole.entities.SIARecord.create({
        assessment_id,
        assessor_email: assessor,
        ...defaultSIA,
      });
    }

    return Response.json({ success: true, status: 'in_progress', message: 'SIA initialized' });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});