import { NextResponse } from 'next/server';
import { getAllIntegrations } from '@/lib/integrations/registry';

export async function GET() {
  const servers = getAllIntegrations()
    .filter((i) => i.mcpServerConfig.available)
    .map((i) => ({
      id: i.id,
      serverName: i.mcpServerConfig.serverName,
      isOfficialProviderServer: i.mcpServerConfig.isOfficialProviderServer,
      transport: i.mcpServerConfig.transport,
      endpointPath: i.mcpServerConfig.endpointPath,
      stdioCommand: i.mcpServerConfig.stdioCommand,
      version: i.versionInfo.integrationVersion,
      toolsCount: i.mcpServerConfig.tools.length,
      tools: i.mcpServerConfig.tools.map((t) => t.name),
    }));

  return NextResponse.json({
    status: 'healthy',
    protocol: 'model-context-protocol',
    sdk: '@modelcontextprotocol/sdk',
    serversCount: servers.length,
    servers,
    timestamp: new Date().toISOString(),
  });
}
