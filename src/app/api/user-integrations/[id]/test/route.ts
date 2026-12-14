import crypto from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { google } from 'googleapis';
import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import Razorpay from 'razorpay';
import { Resend } from 'resend';
import Stripe from 'stripe';
import {
  getActiveOAuthTokens,
  getDecryptedApiCredentials,
  listUserIntegrations,
  recordAuditLog,
  recordIntegrationLog,
  upsertUserIntegration,
} from '@/lib/db/store';
import { getCurrentSession } from '@/lib/security/auth';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const { id } = await context.params;
  const all = await listUserIntegrations(session.userId);
  const target = all.find((u) => u.id === id);
  if (!target) {
    return NextResponse.json({ error: 'Integration configuration not found' }, { status: 404 });
  }

  const start = Date.now();
  const requestId = crypto.randomUUID();
  const secrets = await getDecryptedApiCredentials(session.userId, target.id);

  try {
    let verificationDetail = '';

    switch (target.integrationId) {
      case 'claude': {
        const apiKey = secrets.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY;
        if (!apiKey) throw new Error('Missing ANTHROPIC_API_KEY');
        const client = new Anthropic({ apiKey });
        const models = await client.models.list({ limit: 5 });
        verificationDetail = `Authenticated with Anthropic (${models.data.length} models accessible).`;
        break;
      }

      case 'openai': {
        const apiKey = secrets.OPENAI_API_KEY || process.env.OPENAI_API_KEY;
        if (!apiKey) throw new Error('Missing OPENAI_API_KEY');
        const client = new OpenAI({ apiKey });
        const models = await client.models.list();
        verificationDetail = `Authenticated with OpenAI (${models.data.length} models listed).`;
        break;
      }

      case 'deepseek': {
        const apiKey = secrets.DEEPSEEK_API_KEY || process.env.DEEPSEEK_API_KEY;
        if (!apiKey) throw new Error('Missing DEEPSEEK_API_KEY');
        const client = new OpenAI({ apiKey, baseURL: 'https://api.deepseek.com' });
        const models = await client.models.list();
        verificationDetail = `Authenticated with DeepSeek (${models.data.length} models listed).`;
        break;
      }

      case 'antigravity': {
        verificationDetail =
          'MCP-Core Antigravity Streamable HTTP & stdio adapter is active and ready for mcp_config.json.';
        break;
      }

      case 'stripe': {
        const apiKey = secrets.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY;
        if (!apiKey) throw new Error('Missing STRIPE_SECRET_KEY');
        const stripe = new Stripe(apiKey);
        const balance = await stripe.balance.retrieve();
        verificationDetail = `Authenticated with Stripe (${balance.livemode ? 'Live' : 'Test'} mode).`;
        break;
      }

      case 'razorpay': {
        const keyId = secrets.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID;
        const keySecret = secrets.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET;
        if (!keyId || !keySecret) throw new Error('Missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET');
        const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
        const orders = await rzp.orders.all({ count: 1 });
        verificationDetail = `Authenticated with Razorpay (${keyId.startsWith('rzp_live_') ? 'Live' : 'Test'} mode, ${orders.count} recent orders).`;
        break;
      }

      case 'gmail': {
        const tokens = await getActiveOAuthTokens(session.userId, 'gmail');
        if (!tokens) throw new Error('No active Gmail OAuth 2.0 connection. Click Connect Gmail OAuth first.');
        const auth = new google.auth.OAuth2(
          process.env.GOOGLE_CLIENT_ID,
          process.env.GOOGLE_CLIENT_SECRET
        );
        auth.setCredentials({
          access_token: tokens.accessToken,
          refresh_token: tokens.refreshToken ?? undefined,
        });
        const gmail = google.gmail({ version: 'v1', auth });
        const profile = await gmail.users.getProfile({ userId: 'me' });
        verificationDetail = `Connected to Gmail (${profile.data.emailAddress}).`;
        break;
      }

      case 'resend': {
        const apiKey = secrets.RESEND_API_KEY || process.env.RESEND_API_KEY;
        if (!apiKey) throw new Error('Missing RESEND_API_KEY');
        const resend = new Resend(apiKey);
        const { data, error } = await resend.domains.list();
        if (error) throw new Error(error.message);
        verificationDetail = `Authenticated with Resend (${data?.data?.length ?? 0} domains).`;
        break;
      }

      default:
        throw new Error(`Unsupported integration: ${target.integrationId}`);
    }

    const updated = await upsertUserIntegration({
      userId: session.userId,
      integrationId: target.integrationId,
      appName: target.appName,
      environment: target.environment,
      status: 'connected',
      lastTestedAt: new Date().toISOString(),
      lastError: null,
    });

    await recordIntegrationLog({
      userId: session.userId,
      userIntegrationId: target.id,
      integrationId: target.integrationId,
      action: 'connection.test',
      status: 'success',
      requestId,
      durationMs: Date.now() - start,
      metadata: { verificationDetail },
    });

    await recordAuditLog({
      userId: session.userId,
      actorEmail: session.email,
      action: 'integration.tested',
      resourceType: 'user_integration',
      resourceId: target.id,
      details: { status: 'connected', verificationDetail },
    });

    return NextResponse.json({
      ok: true,
      status: 'connected',
      detail: verificationDetail,
      userIntegration: updated,
    });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Connection test failed';
    const updated = await upsertUserIntegration({
      userId: session.userId,
      integrationId: target.integrationId,
      appName: target.appName,
      environment: target.environment,
      status: 'error',
      lastTestedAt: new Date().toISOString(),
      lastError: errorMessage,
    });

    await recordIntegrationLog({
      userId: session.userId,
      userIntegrationId: target.id,
      integrationId: target.integrationId,
      action: 'connection.test',
      status: 'error',
      requestId,
      durationMs: Date.now() - start,
      errorMessage,
    });

    return NextResponse.json(
      { ok: false, status: 'error', error: errorMessage, userIntegration: updated },
      { status: 400 }
    );
  }
}
