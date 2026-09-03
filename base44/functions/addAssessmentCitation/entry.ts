import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const { event, data } = await req.json();

    // Only process create events for assessments that don't already have a citation
    if (event.type !== "create") {
      return Response.json({ skipped: true });
    }

    if (data?.citation) {
      return Response.json({ skipped: true, reason: "citation already set" });
    }

    const citation = "Clark, Delante. (2026). Cognitive Attentional Standards (C.A.S.): An operational system incorporating Attention Safeguard Models (A.S.M.) and the Sociological Impact Assessment (S.I.A.) for measuring attention harm in digital environments. Proprietary Assessment System.";
    await base44.asServiceRole.entities.Assessment.update(event.entity_id, { citation });

    return Response.json({ success: true, citation });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});