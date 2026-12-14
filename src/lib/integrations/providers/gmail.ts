import type { IntegrationDefinition } from '../types';

export const gmailIntegration: IntegrationDefinition = {
  id: 'gmail',
  providerName: 'Gmail',
  tagline: 'OAuth 2.0 authenticated email sending, reading, searching, drafts, and attachments',
  category: 'email',
  categoryLabel: 'Email Integrations',
  description:
    'Integrate Gmail via Google OAuth 2.0 and the official googleapis Gmail API for reading, searching, drafting, and sending emails with attachment support and explicit send approval.',
  integrationType: 'email',
  supportedCapabilities: [
    'OAuth 2.0 authentication & automatic token refresh',
    'Send emails (RFC 2822 MIME, approval-gated)',
    'Read & search emails (users.messages.list with q query)',
    'Retrieve full email details & attachments',
    'Create draft emails (users.drafts.create)',
    'User-controlled OAuth access revocation',
  ],
  authMethod: 'oauth2',
  requiredCredentials: [
    {
      keyName: 'GOOGLE_CLIENT_ID',
      label: 'Google OAuth Client ID',
      placeholder: '1234567890-abc.apps.googleusercontent.com',
      required: true,
      secret: false,
      description: 'OAuth 2.0 Client ID from Google Cloud Console.',
      envVar: 'GOOGLE_CLIENT_ID',
    },
    {
      keyName: 'GOOGLE_CLIENT_SECRET',
      label: 'Google OAuth Client Secret',
      placeholder: 'GOCSPX-...',
      required: true,
      secret: true,
      description: 'OAuth 2.0 Client Secret from Google Cloud Console.',
      envVar: 'GOOGLE_CLIENT_SECRET',
    },
  ],
  supportedMcpClients: ['Claude Desktop', 'Google Antigravity', 'Cursor'],
  mcpServerConfig: {
    available: true,
    isOfficialProviderServer: false,
    serverName: 'mcp-core-gmail-adapter',
    description:
      'MCP-Core Adapter for Gmail API using encrypted OAuth 2.0 tokens. Email sending requires explicit user approval.',
    transport: 'both',
    endpointPath: '/api/mcp/gmail',
    stdioCommand: 'npx tsx src/mcp/stdio-cli.ts --provider=gmail',
    supportedClients: ['Claude Desktop', 'Google Antigravity', 'Cursor'],
    requiredPermissions: [
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/gmail.compose',
      'https://www.googleapis.com/auth/gmail.send',
    ],
    tools: [
      {
        name: 'gmail_search_messages',
        description: 'Search Gmail messages using standard Gmail query syntax (e.g. from:alice is:unread).',
        requiresApproval: false,
        inputSchemaSummary: { query: 'string', maxResults: 'number (optional)' },
      },
      {
        name: 'gmail_get_message',
        description: 'Retrieve full details of a specific Gmail message by ID.',
        requiresApproval: false,
        inputSchemaSummary: { messageId: 'string' },
      },
      {
        name: 'gmail_create_draft',
        description: 'Create a Gmail draft without sending.',
        requiresApproval: false,
        inputSchemaSummary: { to: 'string', subject: 'string', body: 'string' },
      },
      {
        name: 'gmail_send_message',
        description: 'Send an email via Gmail API (requires explicit user approval).',
        requiresApproval: true,
        inputSchemaSummary: { to: 'string', subject: 'string', body: 'string' },
      },
    ],
    clientConfigExamples: {
      claudeDesktop: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-gmail': {
              command: 'npx',
              args: ['tsx', '/path/to/mcp-core/src/mcp/stdio-cli.ts', '--provider=gmail'],
            },
          },
        },
        null,
        2
      ),
      antigravity: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-gmail': {
              serverUrl: 'http://localhost:3000/api/mcp/gmail',
            },
          },
        },
        null,
        2
      ),
      cursor: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-gmail': {
              url: 'http://localhost:3000/api/mcp/gmail',
            },
          },
        },
        null,
        2
      ),
    },
  },
  sdkInfo: {
    packageName: 'googleapis',
    installCommand: 'npm install googleapis',
    pythonPackage: 'google-api-python-client google-auth-oauthlib',
    pythonInstallCommand: 'pip install google-api-python-client google-auth-oauthlib',
    baseUrl: 'https://gmail.googleapis.com',
    exampleRequest: `import { google } from 'googleapis';

const auth = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);
auth.setCredentials({ access_token, refresh_token });

const gmail = google.gmail({ version: 'v1', auth });
const list = await gmail.users.messages.list({ userId: 'me', maxResults: 10 });`,
    exampleResponse: `{
  "messages": [{ "id": "18f...", "threadId": "18f..." }],
  "resultSizeEstimate": 1
}`,
  },
  manualGuide: {
    overview:
      'Connect Gmail using Google OAuth 2.0 (Authorization Code flow with offline access for refresh tokens) and the official googleapis SDK.',
    prerequisites: ['Google Cloud Project with Gmail API enabled', 'OAuth Consent Screen configured'],
    accountSetup: [
      'Open Google Cloud Console > APIs & Services > Library and enable Gmail API.',
      'Configure OAuth Consent Screen and add test users if in Testing mode.',
      'Create OAuth 2.0 Web Client credentials and add your callback URL (e.g. http://localhost:3000/api/oauth/gmail/callback).',
    ],
    installCommands: {
      node: 'npm install googleapis zod',
      python: 'pip install google-api-python-client google-auth-oauthlib',
    },
    configurationSteps: [
      'Generate an OAuth authorization URL with access_type: "offline" and signed state parameter.',
      'Exchange the authorization code for access_token and refresh_token.',
      'Encrypt tokens at rest with AES-256-GCM before storing in oauth_connections.',
    ],
    envVariables: [
      { name: 'GOOGLE_CLIENT_ID', description: 'OAuth 2.0 Client ID', example: '12345.apps.googleusercontent.com' },
      { name: 'GOOGLE_CLIENT_SECRET', description: 'OAuth 2.0 Client Secret', example: 'GOCSPX-xxxx' },
      { name: 'GOOGLE_REDIRECT_URI', description: 'Authorized redirect URI', example: 'http://localhost:3000/api/oauth/gmail/callback' },
    ],
    backendCodeExample: `import { google } from 'googleapis';

export function getGmailOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}`,
    mcpConfigurationNotes:
      'Use the MCP-Core Gmail adapter after completing the OAuth 2.0 connection in the Workspace.',
    authenticationSetup:
      'OAuth 2.0 with CSRF state validation, encrypted token storage, automatic refresh, and user-controlled revocation.',
    testingProcedures: [
      'Complete OAuth flow and verify gmail.users.getProfile({ userId: "me" }) returns the connected email address.',
      'Test gmail.users.drafts.create before testing gmail.users.messages.send.',
    ],
    commonErrors: [
      {
        error: 'redirect_uri_mismatch',
        cause: 'Callback URL does not exactly match Google Cloud Console.',
        solution: 'Ensure GOOGLE_REDIRECT_URI matches the authorized redirect URI character-for-character.',
      },
      {
        error: 'invalid_grant',
        cause: 'Refresh token expired or revoked by user.',
        solution: 'Prompt the user to re-authorize via OAuth.',
      },
    ],
  },
  aiPromptConfig: {
    architectureNotes:
      'Implement full OAuth 2.0 with signed CSRF state, encrypted refresh tokens, automatic token refresh, and explicit approval before sending emails.',
    backendRequirements: [
      'OAuth authorize and callback routes using googleapis.',
      'AES-256-GCM encrypted token storage and revocation endpoint.',
    ],
    securityRequirements: [
      'Request minimal Gmail scopes needed.',
      'Never expose OAuth tokens to frontend JavaScript.',
    ],
    verificationChecklist: [
      'Verify OAuth state mismatch is rejected.',
      'Verify users.getProfile succeeds after authorization.',
    ],
    pitfallsToAvoid: ['Do not forget access_type: "offline" if you need refresh tokens.'],
  },
  documentationLinks: [
    { label: 'Gmail API Docs', url: 'https://developers.google.com/workspace/gmail/api' },
    { label: 'Google OAuth 2.0 Guide', url: 'https://developers.google.com/identity/protocols/oauth2' },
  ],
  versionInfo: {
    integrationVersion: '1.0.0',
    sdkVersion: 'googleapis ^148.0.0',
    lastVerified: '2026-12-14',
  },
  verificationStatus: 'verified',
  sensitiveActions: ['gmail_send_message'],
};
