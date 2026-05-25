import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const DELANTE = 'delante';
const isDelanteOrAdmin = (user) =>
  user?.role === 'admin' || user?.full_name?.toLowerCase() === DELANTE;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isDelanteOrAdmin(user)) return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json();
    const { action, userId, updates } = body;

    if (action === 'list') {
      const users = await base44.asServiceRole.entities.User.filter({});
      return Response.json({ users });
    }

    if (action === 'update') {
      await base44.asServiceRole.entities.User.update(userId, updates);
      return Response.json({ success: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});