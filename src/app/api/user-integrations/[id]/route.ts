import { NextResponse } from 'next/server';
import { disconnectUserIntegration, recordAuditLog } from '@/lib/db/store';
import { getCurrentSession } from '@/lib/security/auth';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const { id } = await context.params;
  const ok = await disconnectUserIntegration(session.userId, id);
  if (!ok) {
    return NextResponse.json({ error: 'Integration not found' }, { status: 404 });
  }

  await recordAuditLog({
    userId: session.userId,
    actorEmail: session.email,
    action: 'integration.disconnected',
    resourceType: 'user_integration',
    resourceId: id,
  });

  return NextResponse.json({ ok: true });
}
