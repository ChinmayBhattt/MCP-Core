import type { IntegrationDefinition } from '../types';

export const claudeIntegration: IntegrationDefinition = {
  id: 'claude',
  providerName: 'Claude (Anthropic)',
  tagline: 'Messages API, structured tool calling, and native MCP client/server workflows',
  category: 'ai-platforms',
  categoryLabel: 'AI Models & Coding Platforms',
  description:
    'Integrate Anthropic Claude models via the official @anthropic-ai/sdk Messages API, supporting streaming, tool calling, and Model Context Protocol (MCP) server connectivity.',
  integrationType: 'ai_model',
  supportedCapabilities: [
    'Messages API text & multimodal generation',
    'Structured tool calling (tool_use / tool_result)',
    'Streaming server-sent events (SSE)',
    'Native MCP client connectivity (Claude Desktop & Claude Code)',
    'MCP-Core Streamable HTTP & stdio adapter',
  ],
  authMethod: 'api_key',
  requiredCredentials: [
    {
      keyName: 'ANTHROPIC_API_KEY',
      label: 'Anthropic API Key',
      placeholder: 'sk-ant-api03-...',
      required: true,
      secret: true,
      description: 'Server-side API key from Anthropic Console (console.anthropic.com).',
      envVar: 'ANTHROPIC_API_KEY',
    },
  ],
  supportedMcpClients: ['Claude Desktop', 'Claude Code', 'Google Antigravity', 'Cursor'],
  mcpServerConfig: {
    available: true,
    isOfficialProviderServer: false,
    serverName: 'mcp-core-claude-adapter',
    description:
      'MCP-Core Adapter exposing Anthropic Messages API and tool-use workflows as MCP tools, plus official Claude Desktop / Claude Code MCP client configuration.',
    transport: 'both',
    endpointPath: '/api/mcp/claude',
    stdioCommand: 'npx tsx src/mcp/stdio-cli.ts --provider=claude',
    supportedClients: ['Claude Desktop', 'Claude Code', 'Google Antigravity', 'Cursor'],
    requiredPermissions: ['ANTHROPIC_API_KEY'],
    tools: [
      {
        name: 'claude_create_message',
        description: 'Send a prompt to Anthropic Claude Messages API and return the response.',
        requiresApproval: false,
        inputSchemaSummary: {
          prompt: 'string (required)',
          model: 'string (optional, default claude-sonnet-4-20250514)',
          maxTokens: 'number (optional, default 1024)',
        },
      },
      {
        name: 'claude_list_models',
        description: 'List available Anthropic Claude models via the official Models API.',
        requiresApproval: false,
        inputSchemaSummary: {},
      },
    ],
    clientConfigExamples: {
      claudeDesktop: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-claude': {
              command: 'npx',
              args: ['tsx', '/path/to/mcp-core/src/mcp/stdio-cli.ts', '--provider=claude'],
              env: { ANTHROPIC_API_KEY: 'sk-ant-api03-...' },
            },
          },
        },
        null,
        2
      ),
      antigravity: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-claude': {
              serverUrl: 'http://localhost:3000/api/mcp/claude',
            },
          },
        },
        null,
        2
      ),
      cursor: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-claude': {
              url: 'http://localhost:3000/api/mcp/claude',
            },
          },
        },
        null,
        2
      ),
    },
  },
  sdkInfo: {
    packageName: '@anthropic-ai/sdk',
    installCommand: 'npm install @anthropic-ai/sdk',
    pythonPackage: 'anthropic',
    pythonInstallCommand: 'pip install anthropic',
    baseUrl: 'https://api.anthropic.com',
    exampleRequest: `import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const message = await anthropic.messages.create({
  model: 'claude-sonnet-4-20250514',
  max_tokens: 1024,
  messages: [{ role: 'user', content: 'Summarize our integration status.' }],
});`,
    exampleResponse: `{
  "id": "msg_01XFDUDYJgAACzvnptvVoYEL",
  "type": "message",
  "role": "assistant",
  "model": "claude-sonnet-4-20250514",
  "content": [{ "type": "text", "text": "..." }],
  "usage": { "input_tokens": 14, "output_tokens": 62 }
}`,
  },
  manualGuide: {
    overview:
      'Connect your application to Anthropic Claude using the official @anthropic-ai/sdk on the server side. Never expose ANTHROPIC_API_KEY in browser bundles.',
    prerequisites: ['Node.js 18+ or Python 3.9+', 'Anthropic Console account with API credits'],
    accountSetup: [
      'Sign in at https://console.anthropic.com/',
      'Navigate to API Keys and create a new secret key.',
      'Store the key in your server environment variables as ANTHROPIC_API_KEY.',
    ],
    installCommands: {
      node: 'npm install @anthropic-ai/sdk zod',
      python: 'pip install anthropic pydantic',
    },
    configurationSteps: [
      'Create a server-only Anthropic client module.',
      'Validate incoming user payloads with Zod before calling anthropic.messages.create().',
      'Optionally define tools with JSON Schema input_schema for structured tool calling.',
    ],
    envVariables: [
      {
        name: 'ANTHROPIC_API_KEY',
        description: 'Secret API key from Anthropic Console',
        example: 'sk-ant-api03-xxxxxxxxxxxxxxxx',
      },
    ],
    backendCodeExample: `import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';

const RequestSchema = z.object({
  prompt: z.string().min(1).max(16000),
  system: z.string().optional(),
});

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function runClaudeCompletion(input: unknown) {
  const { prompt, system } = RequestSchema.parse(input);
  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1024,
    system,
    messages: [{ role: 'user', content: prompt }],
  });
  return response;
}`,
    mcpConfigurationNotes:
      'Claude Desktop and Claude Code natively act as MCP clients. To connect them to MCP-Core tools, add the stdio or Streamable HTTP server entry to claude_desktop_config.json.',
    authenticationSetup:
      'Anthropic uses x-api-key header authentication handled automatically by @anthropic-ai/sdk via process.env.ANTHROPIC_API_KEY.',
    testingProcedures: [
      'Verify ANTHROPIC_API_KEY is loaded on the server.',
      'Call GET https://api.anthropic.com/v1/models (or client.models.list()) to confirm authentication without incurring generation cost.',
      'Test a single-turn Messages API request and verify status 200.',
    ],
    commonErrors: [
      {
        error: '401 authentication_error',
        cause: 'Missing or invalid ANTHROPIC_API_KEY.',
        solution: 'Verify the key in Anthropic Console and ensure it is not truncated or exposed client-side.',
      },
      {
        error: '429 rate_limit_error',
        cause: 'Exceeded requests-per-minute or tokens-per-minute tier limits.',
        solution: 'Implement exponential backoff and request queuing.',
      },
    ],
  },
  aiPromptConfig: {
    architectureNotes:
      'Keep all Anthropic SDK calls in server-side API routes or backend services. Use Zod for request validation and stream or return structured JSON responses.',
    backendRequirements: [
      'Instantiate Anthropic client using process.env.ANTHROPIC_API_KEY.',
      'Implement a server endpoint that validates input, calls anthropic.messages.create(), and handles APIError.',
      'Support tool_use blocks if the application requires structured function execution.',
    ],
    securityRequirements: [
      'Never import @anthropic-ai/sdk or reference ANTHROPIC_API_KEY in client components.',
      'Enforce authentication and rate limiting on your API route before invoking Claude.',
    ],
    verificationChecklist: [
      'Verify client.models.list() succeeds with 200 OK.',
      'Confirm invalid/empty prompts return 400 validation errors.',
      'Verify API key is absent from frontend build output.',
    ],
    pitfallsToAvoid: [
      'Do not hardcode deprecated model IDs; use current Anthropic model identifiers.',
      'Do not stream raw API errors directly to end users.',
    ],
  },
  documentationLinks: [
    { label: 'Anthropic API Docs', url: 'https://docs.anthropic.com/' },
    { label: 'Messages API Reference', url: 'https://docs.anthropic.com/en/api/messages' },
    { label: 'Model Context Protocol', url: 'https://modelcontextprotocol.io/' },
  ],
  versionInfo: {
    integrationVersion: '1.0.0',
    sdkVersion: '@anthropic-ai/sdk ^0.52.0',
    lastVerified: '2026-12-14',
  },
  verificationStatus: 'verified',
  sensitiveActions: [],
};
