import type { IntegrationDefinition } from '../types';

export const openaiIntegration: IntegrationDefinition = {
  id: 'openai',
  providerName: 'ChatGPT / OpenAI',
  tagline: 'OpenAI Responses & Chat Completions APIs, function calling, and MCP workflows',
  category: 'ai-platforms',
  categoryLabel: 'AI Models & Coding Platforms',
  description:
    'Integrate OpenAI GPT models using the official openai Node.js/Python SDK with structured function/tool calling, streaming, and MCP-compatible tool workflows.',
  integrationType: 'ai_model',
  supportedCapabilities: [
    'Chat Completions & Responses API',
    'Structured function/tool calling with JSON Schema',
    'Streaming responses',
    'MCP-Core Streamable HTTP & stdio adapter',
  ],
  authMethod: 'api_key',
  requiredCredentials: [
    {
      keyName: 'OPENAI_API_KEY',
      label: 'OpenAI API Key',
      placeholder: 'sk-proj-...',
      required: true,
      secret: true,
      description: 'Server-side API key from platform.openai.com/api-keys.',
      envVar: 'OPENAI_API_KEY',
    },
  ],
  supportedMcpClients: ['Claude Desktop', 'Google Antigravity', 'Cursor', 'OpenAI Agents SDK'],
  mcpServerConfig: {
    available: true,
    isOfficialProviderServer: false,
    serverName: 'mcp-core-openai-adapter',
    description:
      'MCP-Core Adapter wrapping OpenAI Chat Completions and model listing into validated MCP tools.',
    transport: 'both',
    endpointPath: '/api/mcp/openai',
    stdioCommand: 'npx tsx src/mcp/stdio-cli.ts --provider=openai',
    supportedClients: ['Claude Desktop', 'Google Antigravity', 'Cursor'],
    requiredPermissions: ['OPENAI_API_KEY'],
    tools: [
      {
        name: 'openai_chat_completion',
        description: 'Execute a chat completion using the official OpenAI SDK.',
        requiresApproval: false,
        inputSchemaSummary: {
          prompt: 'string (required)',
          model: 'string (optional, default gpt-4o-mini)',
        },
      },
      {
        name: 'openai_list_models',
        description: 'Verify credentials and list available OpenAI models.',
        requiresApproval: false,
        inputSchemaSummary: {},
      },
    ],
    clientConfigExamples: {
      claudeDesktop: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-openai': {
              command: 'npx',
              args: ['tsx', '/path/to/mcp-core/src/mcp/stdio-cli.ts', '--provider=openai'],
              env: { OPENAI_API_KEY: 'sk-proj-...' },
            },
          },
        },
        null,
        2
      ),
      antigravity: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-openai': {
              serverUrl: 'http://localhost:3000/api/mcp/openai',
            },
          },
        },
        null,
        2
      ),
      cursor: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-openai': {
              url: 'http://localhost:3000/api/mcp/openai',
            },
          },
        },
        null,
        2
      ),
    },
  },
  sdkInfo: {
    packageName: 'openai',
    installCommand: 'npm install openai',
    pythonPackage: 'openai',
    pythonInstallCommand: 'pip install openai',
    baseUrl: 'https://api.openai.com/v1',
    exampleRequest: `import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const completion = await openai.chat.completions.create({
  model: 'gpt-4o-mini',
  messages: [{ role: 'user', content: 'Hello from MCP-Core' }],
});`,
    exampleResponse: `{
  "id": "chatcmpl-9x...",
  "object": "chat.completion",
  "model": "gpt-4o-mini",
  "choices": [{ "index": 0, "message": { "role": "assistant", "content": "..." } }]
}`,
  },
  manualGuide: {
    overview:
      'Connect your backend to OpenAI using the official openai SDK for Chat Completions, function calling, and structured outputs.',
    prerequisites: ['Node.js 18+ or Python 3.9+', 'OpenAI Platform account with billing enabled'],
    accountSetup: [
      'Sign in at https://platform.openai.com/',
      'Generate a project API key under API Keys.',
      'Set OPENAI_API_KEY in your server environment.',
    ],
    installCommands: {
      node: 'npm install openai zod',
      python: 'pip install openai pydantic',
    },
    configurationSteps: [
      'Initialize OpenAI client on the server.',
      'Define Zod schemas for user input and optional tool definitions.',
      'Handle OpenAI.APIError gracefully with proper HTTP status codes.',
    ],
    envVariables: [
      {
        name: 'OPENAI_API_KEY',
        description: 'OpenAI secret API key',
        example: 'sk-proj-xxxxxxxxxxxxxxxx',
      },
    ],
    backendCodeExample: `import OpenAI from 'openai';
import { z } from 'zod';

const PromptSchema = z.object({
  prompt: z.string().min(1).max(16000),
  model: z.string().default('gpt-4o-mini'),
});

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function runOpenAICompletion(input: unknown) {
  const { prompt, model } = PromptSchema.parse(input);
  return client.chat.completions.create({
    model,
    messages: [{ role: 'user', content: prompt }],
  });
}`,
    mcpConfigurationNotes:
      'Use the MCP-Core OpenAI adapter if you want MCP clients (Claude Desktop, Antigravity, Cursor) to invoke OpenAI models as standardized MCP tools.',
    authenticationSetup: 'Bearer token authentication via OPENAI_API_KEY handled by the official SDK.',
    testingProcedures: [
      'Call client.models.list() to verify API key validity without token charges.',
      'Send a test chat completion and assert choices[0].message.content is non-empty.',
    ],
    commonErrors: [
      {
        error: '401 Incorrect API key provided',
        cause: 'Invalid or revoked OPENAI_API_KEY.',
        solution: 'Regenerate key in OpenAI Platform and update .env.',
      },
      {
        error: '429 insufficient_quota',
        cause: 'Account has no remaining API credits.',
        solution: 'Add billing credits in platform.openai.com/settings/organization/billing.',
      },
    ],
  },
  aiPromptConfig: {
    architectureNotes:
      'Use the official openai SDK exclusively in server-side routes. Implement function calling with strict JSON schemas where structured actions are needed.',
    backendRequirements: [
      'Initialize OpenAI({ apiKey: process.env.OPENAI_API_KEY }).',
      'Validate payloads with Zod and catch OpenAI.APIError.',
    ],
    securityRequirements: [
      'Never expose OPENAI_API_KEY to browser code or NEXT_PUBLIC_ variables.',
      'Apply per-user rate limiting before forwarding prompts to OpenAI.',
    ],
    verificationChecklist: [
      'Test client.models.list() returns 200.',
      'Verify error handling on invalid input and missing key.',
    ],
    pitfallsToAvoid: ['Do not use dangerouslyAllowBrowser: true in production web apps.'],
  },
  documentationLinks: [
    { label: 'OpenAI Platform Docs', url: 'https://platform.openai.com/docs/' },
    { label: 'Chat Completions API', url: 'https://platform.openai.com/docs/api-reference/chat' },
  ],
  versionInfo: {
    integrationVersion: '1.0.0',
    sdkVersion: 'openai ^4.104.0',
    lastVerified: '2026-12-14',
  },
  verificationStatus: 'verified',
  sensitiveActions: [],
};
