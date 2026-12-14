import type { IntegrationDefinition } from '../types';

export const deepseekIntegration: IntegrationDefinition = {
  id: 'deepseek',
  providerName: 'DeepSeek',
  tagline: 'OpenAI-compatible DeepSeek API (deepseek-chat & deepseek-reasoner) and MCP adapter',
  category: 'ai-platforms',
  categoryLabel: 'AI Models & Coding Platforms',
  description:
    'Integrate DeepSeek language and reasoning models via the official OpenAI-compatible REST API (https://api.deepseek.com) and an MCP-Core adapter.',
  integrationType: 'ai_model',
  supportedCapabilities: [
    'deepseek-chat & deepseek-reasoner completions',
    'OpenAI SDK compatibility (baseURL: https://api.deepseek.com)',
    'Function/tool calling & JSON output',
    'MCP-Core Streamable HTTP & stdio adapter',
  ],
  authMethod: 'api_key',
  requiredCredentials: [
    {
      keyName: 'DEEPSEEK_API_KEY',
      label: 'DeepSeek API Key',
      placeholder: 'sk-...',
      required: true,
      secret: true,
      description: 'API key generated from platform.deepseek.com.',
      envVar: 'DEEPSEEK_API_KEY',
    },
  ],
  supportedMcpClients: ['Claude Desktop', 'Google Antigravity', 'Cursor'],
  mcpServerConfig: {
    available: true,
    isOfficialProviderServer: false,
    serverName: 'mcp-core-deepseek-adapter',
    description:
      'MCP-Core Adapter for DeepSeek API (DeepSeek does not host an official public MCP server; MCP-Core wraps its OpenAI-compatible API).',
    transport: 'both',
    endpointPath: '/api/mcp/deepseek',
    stdioCommand: 'npx tsx src/mcp/stdio-cli.ts --provider=deepseek',
    supportedClients: ['Claude Desktop', 'Google Antigravity', 'Cursor'],
    requiredPermissions: ['DEEPSEEK_API_KEY'],
    tools: [
      {
        name: 'deepseek_chat_completion',
        description: 'Run a prompt against deepseek-chat or deepseek-reasoner.',
        requiresApproval: false,
        inputSchemaSummary: {
          prompt: 'string (required)',
          model: 'deepseek-chat | deepseek-reasoner (optional)',
        },
      },
    ],
    clientConfigExamples: {
      claudeDesktop: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-deepseek': {
              command: 'npx',
              args: ['tsx', '/path/to/mcp-core/src/mcp/stdio-cli.ts', '--provider=deepseek'],
              env: { DEEPSEEK_API_KEY: 'sk-...' },
            },
          },
        },
        null,
        2
      ),
      antigravity: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-deepseek': {
              serverUrl: 'http://localhost:3000/api/mcp/deepseek',
            },
          },
        },
        null,
        2
      ),
      cursor: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-deepseek': {
              url: 'http://localhost:3000/api/mcp/deepseek',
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
    baseUrl: 'https://api.deepseek.com',
    exampleRequest: `import OpenAI from 'openai';

const deepseek = new OpenAI({
  baseURL: 'https://api.deepseek.com',
  apiKey: process.env.DEEPSEEK_API_KEY,
});

const response = await deepseek.chat.completions.create({
  model: 'deepseek-chat',
  messages: [{ role: 'user', content: 'Explain MCP in two sentences.' }],
});`,
    exampleResponse: `{
  "id": "ds-...",
  "model": "deepseek-chat",
  "choices": [{ "message": { "role": "assistant", "content": "..." } }]
}`,
  },
  manualGuide: {
    overview:
      'DeepSeek provides an OpenAI-compatible API at https://api.deepseek.com, allowing you to use the standard openai SDK with DEEPSEEK_API_KEY.',
    prerequisites: ['Node.js 18+ or Python 3.9+', 'DeepSeek Platform account'],
    accountSetup: [
      'Create an account at https://platform.deepseek.com/',
      'Create an API key and store it as DEEPSEEK_API_KEY.',
    ],
    installCommands: {
      node: 'npm install openai zod',
      python: 'pip install openai pydantic',
    },
    configurationSteps: [
      'Instantiate OpenAI with baseURL: "https://api.deepseek.com".',
      'Select model "deepseek-chat" for general tasks or "deepseek-reasoner" for reasoning.',
    ],
    envVariables: [
      {
        name: 'DEEPSEEK_API_KEY',
        description: 'DeepSeek secret API key',
        example: 'sk-xxxxxxxxxxxxxxxx',
      },
    ],
    backendCodeExample: `import OpenAI from 'openai';

const deepseek = new OpenAI({
  baseURL: 'https://api.deepseek.com',
  apiKey: process.env.DEEPSEEK_API_KEY,
});

export async function runDeepSeek(prompt: string, model: 'deepseek-chat' | 'deepseek-reasoner' = 'deepseek-chat') {
  return deepseek.chat.completions.create({
    model,
    messages: [{ role: 'user', content: prompt }],
  });
}`,
    mcpConfigurationNotes:
      'DeepSeek does not provide an official hosted MCP server. Use the MCP-Core DeepSeek adapter to expose DeepSeek to MCP clients.',
    authenticationSetup: 'Bearer token via DEEPSEEK_API_KEY.',
    testingProcedures: [
      'Call GET https://api.deepseek.com/models with Authorization: Bearer $DEEPSEEK_API_KEY.',
      'Run a short completion against deepseek-chat.',
    ],
    commonErrors: [
      {
        error: '401 Authentication Fails',
        cause: 'Invalid DEEPSEEK_API_KEY or wrong baseURL.',
        solution: 'Confirm baseURL is https://api.deepseek.com and key is active.',
      },
    ],
  },
  aiPromptConfig: {
    architectureNotes:
      'Use the official openai SDK configured with baseURL: "https://api.deepseek.com" on the backend.',
    backendRequirements: [
      'Initialize OpenAI client with baseURL: "https://api.deepseek.com" and DEEPSEEK_API_KEY.',
      'Support deepseek-chat and deepseek-reasoner models.',
    ],
    securityRequirements: ['Keep DEEPSEEK_API_KEY strictly on the server.'],
    verificationChecklist: ['Verify /models endpoint responds with 200 OK.'],
    pitfallsToAvoid: ['Do not pass OpenAI-only model names like gpt-4o to api.deepseek.com.'],
  },
  documentationLinks: [
    { label: 'DeepSeek API Docs', url: 'https://api-docs.deepseek.com/' },
  ],
  versionInfo: {
    integrationVersion: '1.0.0',
    sdkVersion: 'openai ^4.104.0 (OpenAI-compatible)',
    lastVerified: '2026-12-14',
  },
  verificationStatus: 'verified',
  sensitiveActions: [],
};
