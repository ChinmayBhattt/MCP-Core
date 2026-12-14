import { NextResponse } from 'next/server';
import { getStorageMode } from '@/lib/db/store';
import { getAllIntegrations } from '@/lib/integrations/registry';

export async function GET() {
  const integrations = getAllIntegrations();
  return NextResponse.json({
    status: 'ok',
    service: 'mcp-core',
    version: '1.0.0',
    storageMode: getStorageMode(),
    integrationsCount: integrations.length,
    mcpServersCount: integrations.filter((i) => i.mcpServerConfig.available).length,
    timestamp: new Date().toISOString(),
  });
}
