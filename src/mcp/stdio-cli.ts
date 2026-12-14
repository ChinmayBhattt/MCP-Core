#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createProviderMcpServer } from './servers';

async function main() {
  const arg = process.argv.find((a) => a.startsWith('--provider='));
  const providerId = arg ? arg.split('=')[1] : 'claude';

  const server = createProviderMcpServer(providerId, { secrets: {} });
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[MCP-Core] stdio server started for provider=${providerId}`);
}

main().catch((err) => {
  console.error('[MCP-Core] stdio server failed:', err);
  process.exit(1);
});
