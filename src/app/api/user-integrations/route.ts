import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  listCredentialPreviews,
  listUserIntegrations,
  recordAuditLog,
  saveApiCredentials,
  upsertUserIntegration,
} from '@/lib/db/store';
import { getIntegrationById } from '@/lib/integrations/registry';
import { getCurrentSession } from '@/lib/security/auth';

const SaveIntegrationSchema = z.object({
  integrationId: z.string().min(1),
  appName: z.string().min(1).max(64).default('default-app'),
  environment: z.enum(['development', 'staging', 'production']).default('development'),
  credentials: z.record(z.string(), z.string()).default({}),
});

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const items = await listUserIntegrations(session.userId);
  const enriched = await Promise.all(
    items.map(async (item) => ({
      ...item,
      credentials: await listCredentialPreviews(session.userId, item.id),
    }))
  );

  return NextResponse.json({ userIntegrations: enriched });
}

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = SaveIntegrationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid integration configuration', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const def = getIntegrationById(parsed.data.integrationId);
    if (!def) {
      return NextResponse.json({ error: 'Unknown integration ID' }, { status: 404 });
    }

    const userIntegration = await upsertUserIntegration({
      userId: session.userId,
      integrationId: def.id,
      appName: parsed.data.appName,
      environment: parsed.data.environment,
      status: 'configured',
      lastError: null,
    });

    const previews = await saveApiCredentials({
      userId: session.userId,
      userIntegrationId: userIntegration.id,
      credentials: parsed.data.credentials,
    });

    await recordAuditLog({
      userId: session.userId,
      actorEmail: session.email,
      action: 'integration.configured',
      resourceType: 'user_integration',
      resourceId: userIntegration.id,
      details: {
        integrationId: def.id,
        appName: parsed.data.appName,
        environment: parsed.data.environment,
        keysUpdated: previews.map((p) => p.keyName),
      },
    });

    return NextResponse.json({
      userIntegration: {
        ...userIntegration,
        credentials: previews,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save integration' },
      { status: 500 }
    );
  }
}
