import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { NextResponse } from 'next/server';
import { getActiveOAuthTokens, getDecryptedApiCredentials, listUserIntegrations } from '@/lib/db/store';
import { getIntegrationById } from '@/lib/integrations/registry';
import { getCurrentSession } from '@/lib/security/auth';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { createProviderMcpServer, type McpRuntimeCredentials } from '@/mcp/servers';

async function handleMcpRequest(
  request: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const integration = getIntegrationById(provider);
  if (!integration || !integration.mcpServerConfig.available) {
    return NextResponse.json({ error: `MCP server not found for provider: ${provider}` }, { status: 404 });
  }

  const ip = request.headers.get('x-forwarded-for') ?? 'local';
  const rl = checkRateLimit(`mcp:${provider}:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const creds: McpRuntimeCredentials = { secrets: {} };
  const session = await getCurrentSession();
  if (session) {
    creds.userId = session.userId;
    const userInts = await listUserIntegrations(session.userId);
    const match = userInts.find((u) => u.integrationId === provider && u.status !== 'disconnected');
    if (match) {
      creds.userIntegrationId = match.id;
      creds.secrets = await getDecryptedApiCredentials(session.userId, match.id);
    }
    if (provider === 'gmail') {
      creds.oauth = await getActiveOAuthTokens(session.userId, 'gmail');
    }
  }

  const server = createProviderMcpServer(provider, creds);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await transport.close();
    await server.close();
  }
}

export async function POST(request: Request, context: { params: Promise<{ provider: string }> }) {
  return handleMcpRequest(request, context);
}

export async function GET(request: Request, context: { params: Promise<{ provider: string }> }) {
  return handleMcpRequest(request, context);
}

export async function DELETE(request: Request, context: { params: Promise<{ provider: string }> }) {
  return handleMcpRequest(request, context);
}
