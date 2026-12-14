import type { IntegrationDefinition } from '../types';

export const resendIntegration: IntegrationDefinition = {
  id: 'resend',
  providerName: 'Resend',
  tagline: 'Transactional email API, attachments, email retrieval, and domain-verified sending',
  category: 'email',
  categoryLabel: 'Email Integrations',
  description:
    'Integrate Resend transactional email using the official resend SDK with API-key authentication, email sending, email detail retrieval, attachments, and explicit send approval.',
  integrationType: 'email',
  supportedCapabilities: [
    'Send transactional emails (resend.emails.send, approval-gated)',
    'Retrieve sent email details (resend.emails.get)',
    'Attachment support (Base64 / Buffer)',
    'Batch email sending (resend.batch.send)',
    'API key domain & permission scoping',
  ],
  authMethod: 'api_key',
  requiredCredentials: [
    {
      keyName: 'RESEND_API_KEY',
      label: 'Resend API Key',
      placeholder: 're_...',
      required: true,
      secret: true,
      description: 'API key from resend.com/api-keys.',
      envVar: 'RESEND_API_KEY',
    },
  ],
  supportedMcpClients: ['Claude Desktop', 'Google Antigravity', 'Cursor'],
  mcpServerConfig: {
    available: true,
    isOfficialProviderServer: false,
    serverName: 'mcp-core-resend-adapter',
    description:
      'MCP-Core Adapter for Resend SDK. Sending emails requires explicit user approval.',
    transport: 'both',
    endpointPath: '/api/mcp/resend',
    stdioCommand: 'npx tsx src/mcp/stdio-cli.ts --provider=resend',
    supportedClients: ['Claude Desktop', 'Google Antigravity', 'Cursor'],
    requiredPermissions: ['RESEND_API_KEY'],
    tools: [
      {
        name: 'resend_send_email',
        description: 'Send a transactional email via Resend (requires explicit approval).',
        requiresApproval: true,
        inputSchemaSummary: {
          from: 'string (verified sender)',
          to: 'string',
          subject: 'string',
          html: 'string',
        },
      },
      {
        name: 'resend_get_email',
        description: 'Retrieve delivery details for a sent email by ID.',
        requiresApproval: false,
        inputSchemaSummary: { emailId: 'string' },
      },
      {
        name: 'resend_list_domains',
        description: 'List verified sending domains to test API key connectivity.',
        requiresApproval: false,
        inputSchemaSummary: {},
      },
    ],
    clientConfigExamples: {
      claudeDesktop: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-resend': {
              command: 'npx',
              args: ['tsx', '/path/to/mcp-core/src/mcp/stdio-cli.ts', '--provider=resend'],
              env: { RESEND_API_KEY: 're_...' },
            },
          },
        },
        null,
        2
      ),
      antigravity: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-resend': {
              serverUrl: 'http://localhost:3000/api/mcp/resend',
            },
          },
        },
        null,
        2
      ),
      cursor: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-resend': {
              url: 'http://localhost:3000/api/mcp/resend',
            },
          },
        },
        null,
        2
      ),
    },
  },
  sdkInfo: {
    packageName: 'resend',
    installCommand: 'npm install resend',
    pythonPackage: 'resend',
    pythonInstallCommand: 'pip install resend',
    baseUrl: 'https://api.resend.com',
    exampleRequest: `import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

const { data, error } = await resend.emails.send({
  from: 'MCP-Core <onboarding@resend.dev>',
  to: ['developer@example.com'],
  subject: 'Integration Verified',
  html: '<p>Your Resend integration is live.</p>',
});`,
    exampleResponse: `{
  "id": "49a3999c-0ce1-4ea6-ab68-afcd6dc2e794"
}`,
  },
  manualGuide: {
    overview:
      'Use the official resend Node.js or Python SDK for reliable transactional email delivery with verified domains.',
    prerequisites: ['Resend account', 'Verified sending domain (or onboarding@resend.dev for testing)'],
    accountSetup: [
      'Sign in at https://resend.com/',
      'Add and verify your sending domain under Domains.',
      'Create an API key under API Keys and set RESEND_API_KEY.',
    ],
    installCommands: {
      node: 'npm install resend zod',
      python: 'pip install resend',
    },
    configurationSteps: [
      'Initialize Resend(process.env.RESEND_API_KEY) on the server.',
      'Validate recipient, subject, and body with Zod.',
      'Handle { data, error } tuple returned by resend.emails.send().',
    ],
    envVariables: [
      { name: 'RESEND_API_KEY', description: 'Resend secret API key', example: 're_123456789' },
    ],
    backendCodeExample: `import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendTransactionalEmail(params: {
  from: string;
  to: string;
  subject: string;
  html: string;
}) {
  const { data, error } = await resend.emails.send(params);
  if (error) throw new Error(error.message);
  return data;
}`,
    mcpConfigurationNotes:
      'Resend does not host a built-in MCP server; use the MCP-Core Resend adapter with explicit approval enabled for email sending.',
    authenticationSetup: 'Bearer token via RESEND_API_KEY.',
    testingProcedures: [
      'Call resend.domains.list() to verify API key authentication without sending an email.',
      'Send a test email to your own verified address using onboarding@resend.dev.',
    ],
    commonErrors: [
      {
        error: 'validation_error: The domain is not verified',
        cause: 'Sending from an unverified domain.',
        solution: 'Verify your domain DNS records in Resend or use onboarding@resend.dev for initial testing.',
      },
    ],
  },
  aiPromptConfig: {
    architectureNotes:
      'Keep RESEND_API_KEY strictly on the server. Validate email inputs with Zod and gate bulk or user-triggered sends behind auth and rate limiting.',
    backendRequirements: [
      'Initialize Resend(process.env.RESEND_API_KEY).',
      'Check the returned error object and log delivery IDs.',
    ],
    securityRequirements: ['Never expose RESEND_API_KEY to the browser.'],
    verificationChecklist: ['Verify resend.domains.list() returns 200 OK.'],
    pitfallsToAvoid: ['Do not send from unverified custom domains in production.'],
  },
  documentationLinks: [
    { label: 'Resend Docs', url: 'https://resend.com/docs' },
    { label: 'Resend Node.js SDK', url: 'https://resend.com/docs/send-with-nodejs' },
  ],
  versionInfo: {
    integrationVersion: '1.0.0',
    sdkVersion: 'resend ^4.5.2',
    lastVerified: '2026-12-14',
  },
  verificationStatus: 'verified',
  sensitiveActions: ['resend_send_email'],
};
