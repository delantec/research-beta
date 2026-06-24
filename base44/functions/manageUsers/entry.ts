import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const DELANTE = 'delante';
const isDelanteOrAdmin = (user) =>
  user?.role === 'admin' || user?.full_name?.toLowerCase() === DELANTE;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();

    // Allow any authenticated user to list for messaging
    if (body.action === 'listForMessaging') {
      const users = await base44.asServiceRole.entities.User.filter({});
      const simplified = users.map(u => ({
        id: u.id,
        email: u.email,
        full_name: u.full_name,
        role: u.role,
      }));
      return Response.json({ users: simplified });
    }

    if (!isDelanteOrAdmin(user)) return Response.json({ error: 'Forbidden' }, { status: 403 });
    const { action, userId, updates } = body;

    if (action === 'list') {
      const users = await base44.asServiceRole.entities.User.filter({});
      return Response.json({ users });
    }

    if (action === 'update') {
      await base44.asServiceRole.entities.User.update(userId, updates);
      return Response.json({ success: true });
    }

    if (action === 'delete') {
      await base44.asServiceRole.entities.User.delete(userId);
      return Response.json({ success: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});