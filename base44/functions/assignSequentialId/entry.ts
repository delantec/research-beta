import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { assessment_id } = await req.json();

    // Get the assessment
    const assessment = await base44.entities.Assessment.get(assessment_id);
    if (!assessment) {
      return Response.json({ error: 'Assessment not found' }, { status: 404 });
    }

    // If already has sequential_id, return it
    if (assessment.sequential_id) {
      return Response.json({ sequential_id: assessment.sequential_id });
    }

    // Get the highest sequential_id so far
    const allAssessments = await base44.asServiceRole.entities.Assessment.list('-created_date', 1000);
    const maxId = Math.max(0, ...allAssessments.filter(a => a.sequential_id).map(a => a.sequential_id));
    const newId = maxId + 1;

    // Update the assessment with the new sequential_id
    await base44.entities.Assessment.update(assessment_id, { sequential_id: newId });

    return Response.json({ sequential_id: newId });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});