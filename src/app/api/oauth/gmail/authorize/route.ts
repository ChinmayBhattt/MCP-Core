import { google } from 'googleapis';
import { NextResponse } from 'next/server';
import { createOAuthState, getCurrentSession } from '@/lib/security/auth';

export async function GET(request: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required before connecting Gmail OAuth' }, { status: 401 });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ||
    `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/oauth/gmail/callback`;

  if (!clientId || !clientSecret) {
    return NextResponse.json(
      {
        error:
          'Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local.',
      },
      { status: 400 }
    );
  }

  const { searchParams } = new URL(request.url);
  const appName = searchParams.get('appName') || 'default-app';

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  const state = createOAuthState(session.userId, 'gmail', appName);

  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/gmail.compose',
      'https://www.googleapis.com/auth/gmail.send',
    ],
    state,
  });

  return NextResponse.redirect(url);
}
