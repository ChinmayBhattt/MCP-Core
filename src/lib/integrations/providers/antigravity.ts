import type { IntegrationDefinition } from '../types';

export const antigravityIntegration: IntegrationDefinition = {
  id: 'antigravity',
  providerName: 'Google Antigravity',
  tagline: 'MCP server configuration, skills, rules, and agentic developer workflow integration',
  category: 'ai-platforms',
  categoryLabel: 'AI Models & Coding Platforms',
  description:
    'Configure Google Antigravity IDE and CLI workflows with verified Model Context Protocol (MCP) servers, workspace rules, and reusable agent skills. Does not expose proprietary model weights or internal engines.',
  integrationType: 'ai_platform',
  supportedCapabilities: [
    'MCP server registration in ~/.gemini/antigravity/mcp_config.json',
    'Streamable HTTP and stdio MCP transport support',
    'Workspace skills (.agents/skills/<name>/SKILL.md) and rules integration',
    'MCP-Core health & capability discovery for Antigravity agents',
  ],
  authMethod: 'mcp_config',
  requiredCredentials: [
    {
      keyName: 'ANTIGRAVITY_MCP_ENDPOINT',
      label: 'MCP-Core Server URL',
      placeholder: 'http://localhost:3000/api/mcp/antigravity',
      required: false,
      secret: false,
      description: 'Streamable HTTP endpoint for Antigravity mcp_config.json (optional for local stdio).',
      envVar: 'ANTIGRAVITY_MCP_ENDPOINT',
    },
  ],
  supportedMcpClients: ['Google Antigravity', 'Claude Desktop', 'Cursor'],
  mcpServerConfig: {
    available: true,
    isOfficialProviderServer: false,
    serverName: 'mcp-core-antigravity-adapter',
    description:
      'MCP-Core developer workflow adapter providing repository integration inspection and MCP configuration validation for Google Antigravity.',
    transport: 'both',
    endpointPath: '/api/mcp/antigravity',
    stdioCommand: 'npx tsx src/mcp/stdio-cli.ts --provider=antigravity',
    supportedClients: ['Google Antigravity'],
    requiredPermissions: ['Local workspace read access or HTTP endpoint access'],
    tools: [
      {
        name: 'antigravity_validate_mcp_config',
        description: 'Validate a Google Antigravity mcp_config.json payload against supported transport schemas.',
        requiresApproval: false,
        inputSchemaSummary: {
          configJson: 'string (required JSON string)',
        },
      },
      {
        name: 'antigravity_generate_skill_stub',
        description: 'Generate a compliant SKILL.md template for .agents/skills/ in a repository.',
        requiresApproval: false,
        inputSchemaSummary: {
          skillName: 'string (required)',
          description: 'string (required)',
        },
      },
    ],
    clientConfigExamples: {
      claudeDesktop: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-antigravity': {
              command: 'npx',
              args: ['tsx', '/path/to/mcp-core/src/mcp/stdio-cli.ts', '--provider=antigravity'],
            },
          },
        },
        null,
        2
      ),
      antigravity: JSON.stringify(
        {
          mcpServers: {
            'mcp-core': {
              serverUrl: 'http://localhost:3000/api/mcp/antigravity',
            },
          },
        },
        null,
        2
      ),
      cursor: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-antigravity': {
              url: 'http://localhost:3000/api/mcp/antigravity',
            },
          },
        },
        null,
        2
      ),
    },
  },
  sdkInfo: {
    packageName: '@modelcontextprotocol/sdk',
    installCommand: 'npm install @modelcontextprotocol/sdk zod',
    baseUrl: 'https://antigravity.google',
    exampleRequest: `// ~/.gemini/antigravity/mcp_config.json
{
  "mcpServers": {
    "mcp-core": {
      "serverUrl": "http://localhost:3000/api/mcp/antigravity"
    }
  }
}`,
    exampleResponse: `{
  "status": "connected",
  "transport": "streamable-http",
  "toolsRegistered": 2
}`,
  },
  manualGuide: {
    overview:
      'Integrate your project or MCP servers with Google Antigravity by configuring ~/.gemini/antigravity/mcp_config.json and adding workspace-level skills or rules.',
    prerequisites: ['Google Antigravity IDE or CLI installed', 'Node.js 18+ for local MCP servers'],
    accountSetup: [
      'Open Google Antigravity and sign in with your Google account.',
      'Locate your Antigravity MCP configuration file at ~/.gemini/antigravity/mcp_config.json.',
    ],
    installCommands: {
      node: 'npm install @modelcontextprotocol/sdk zod',
    },
    configurationSteps: [
      'Add an entry under mcpServers in ~/.gemini/antigravity/mcp_config.json using either command/args (stdio) or serverUrl (Streamable HTTP).',
      'Create project-specific skills in .agents/skills/<skill-name>/SKILL.md.',
      'Reload MCP servers in Antigravity Settings to discover the exposed tools.',
    ],
    envVariables: [
      {
        name: 'ANTIGRAVITY_MCP_ENDPOINT',
        description: 'Streamable HTTP URL for remote MCP server connections',
        example: 'http://localhost:3000/api/mcp/antigravity',
      },
    ],
    backendCodeExample: `import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

export function createAntigravityWorkflowServer() {
  const server = new McpServer({
    name: 'mcp-core-antigravity-adapter',
    version: '1.0.0',
  });

  server.tool(
    'antigravity_generate_skill_stub',
    { skillName: z.string().min(1), description: z.string().min(1) },
    async ({ skillName, description }) => ({
      content: [
        {
          type: 'text',
          text: \`---\\nname: \${skillName}\\ndescription: \${description}\\n---\\n\\n# \${skillName}\\n\`,
        },
      ],
    })
  );

  return server;
}`,
    mcpConfigurationNotes:
      'Antigravity natively discovers MCP servers declared in ~/.gemini/antigravity/mcp_config.json. Never store plaintext secrets in committed repo files; use environment variables.',
    authenticationSetup:
      'Authentication is handled by the Antigravity client session and any per-server environment variables or bearer headers configured for your MCP endpoint.',
    testingProcedures: [
      'Validate mcp_config.json syntax with JSON.parse or the MCP-Core validator.',
      'Ping /api/mcp/health to confirm the Streamable HTTP endpoint is reachable.',
      'Invoke antigravity_validate_mcp_config via MCP to verify schema validation.',
    ],
    commonErrors: [
      {
        error: 'MCP server failed to initialize',
        cause: 'Invalid path in stdio args or unreachable serverUrl.',
        solution: 'Use absolute paths for stdio scripts and ensure the Next.js/MCP server is running.',
      },
    ],
  },
  aiPromptConfig: {
    architectureNotes:
      'Focus strictly on supported MCP server configuration (~/.gemini/antigravity/mcp_config.json), workspace skills (.agents/skills/), and standard MCP SDK tool definitions.',
    backendRequirements: [
      'Expose a compliant MCP server using @modelcontextprotocol/sdk.',
      'Provide valid mcp_config.json snippets for stdio and Streamable HTTP.',
    ],
    securityRequirements: [
      'Never commit secret keys inside mcp_config.json if the file is shared.',
      'Validate all MCP tool arguments with Zod.',
    ],
    verificationChecklist: [
      'Confirm mcp_config.json is valid JSON.',
      'Verify MCP health endpoint returns 200 OK.',
    ],
    pitfallsToAvoid: [
      'Do not fabricate undocumented Antigravity internal APIs or claim access to proprietary model weights.',
    ],
  },
  documentationLinks: [
    { label: 'Google Antigravity', url: 'https://antigravity.google/' },
    { label: 'Model Context Protocol', url: 'https://modelcontextprotocol.io/' },
  ],
  versionInfo: {
    integrationVersion: '1.0.0',
    sdkVersion: '@modelcontextprotocol/sdk ^1.12.0',
    lastVerified: '2026-12-14',
  },
  verificationStatus: 'verified',
  sensitiveActions: [],
};
