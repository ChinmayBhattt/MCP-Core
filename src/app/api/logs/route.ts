import { NextResponse } from 'next/server';
import { listAuditLogs, listIntegrationLogs, listIntegrationUsage } from '@/lib/db/store';
import { getCurrentSession } from '@/lib/security/auth';

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const [logs, usage, auditLogs] = await Promise.all([
    listIntegrationLogs(session.userId, 50),
    listIntegrationUsage(session.userId),
    listAuditLogs(session.userId, 50),
  ]);

  return NextResponse.json({ logs, usage, auditLogs });
}
