import { google } from 'googleapis';
import { NextResponse } from 'next/server';
import { recordAuditLog, saveOAuthConnection, upsertUserIntegration } from '@/lib/db/store';
import { verifyOAuthState } from '@/lib/security/auth';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const errorParam = searchParams.get('error');
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  if (errorParam) {
    return NextResponse.redirect(`${appUrl}/?oauth_error=${encodeURIComponent(errorParam)}`);
  }

  if (!code || !state) {
    return NextResponse.json({ error: 'Missing OAuth code or state' }, { status: 400 });
  }

  const verifiedState = verifyOAuthState(state);
  if (!verifiedState || verifiedState.provider !== 'gmail') {
    return NextResponse.json({ error: 'Invalid or expired OAuth state' }, { status: 400 });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI || `${appUrl}/api/oauth/gmail/callback`;

  if (!clientId || !clientSecret) {
    return NextResponse.json({ error: 'Google OAuth server credentials missing' }, { status: 500 });
  }

  try {
    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
    const profile = await gmail.users.getProfile({ userId: 'me' });
    const emailAddress = profile.data.emailAddress ?? null;

    const userIntegration = await upsertUserIntegration({
      userId: verifiedState.userId,
      integrationId: 'gmail',
      appName: verifiedState.appName,
      environment: 'development',
      status: 'connected',
      lastTestedAt: new Date().toISOString(),
      lastError: null,
      metadata: { connectedEmail: emailAddress },
    });

    await saveOAuthConnection({
      userId: verifiedState.userId,
      userIntegrationId: userIntegration.id,
      provider: 'gmail',
      providerAccountEmail: emailAddress,
      accessToken: tokens.access_token || '',
      refreshToken: tokens.refresh_token ?? null,
      scopes: tokens.scope ? tokens.scope.split(' ') : [],
      expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date).toISOString() : null,
    });

    await recordAuditLog({
      userId: verifiedState.userId,
      actorEmail: emailAddress,
      action: 'oauth.connected',
      resourceType: 'oauth_connection',
      resourceId: userIntegration.id,
      details: { provider: 'gmail', emailAddress },
    });

    return NextResponse.redirect(`${appUrl}/?oauth_connected=gmail`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'OAuth token exchange failed';
    return NextResponse.redirect(`${appUrl}/?oauth_error=${encodeURIComponent(msg)}`);
  }
}
