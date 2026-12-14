import type { IntegrationDefinition } from '../types';

export const razorpayIntegration: IntegrationDefinition = {
  id: 'razorpay',
  providerName: 'Razorpay',
  tagline: 'Orders, payment verification, payment links, refunds, and HMAC webhook security',
  category: 'payments',
  categoryLabel: 'Payments & Financial',
  description:
    'Integrate Razorpay payments using the official razorpay Node.js SDK for order creation, HMAC-SHA256 payment signature verification, payment links, transaction retrieval, refunds, and webhook verification.',
  integrationType: 'payments',
  supportedCapabilities: [
    'Order creation (orders.create)',
    'Payment signature verification (HMAC-SHA256)',
    'Webhook signature verification (x-razorpay-signature)',
    'Transaction & payment retrieval (payments.fetch)',
    'Refund operations (payments.refund, approval-gated)',
    'Payment link generation (paymentLink.create)',
    'Test (rzp_test_) & Live (rzp_live_) environment support',
  ],
  authMethod: 'api_key_secret',
  requiredCredentials: [
    {
      keyName: 'RAZORPAY_KEY_ID',
      label: 'Razorpay Key ID',
      placeholder: 'rzp_test_...',
      required: true,
      secret: false,
      description: 'Key ID from Razorpay Dashboard (rzp_test_ for test mode, rzp_live_ for production).',
      envVar: 'RAZORPAY_KEY_ID',
    },
    {
      keyName: 'RAZORPAY_KEY_SECRET',
      label: 'Razorpay Key Secret',
      placeholder: '••••••••••••••••',
      required: true,
      secret: true,
      description: 'Secret key from Razorpay Dashboard. Never expose to frontend.',
      envVar: 'RAZORPAY_KEY_SECRET',
    },
    {
      keyName: 'RAZORPAY_WEBHOOK_SECRET',
      label: 'Razorpay Webhook Secret',
      placeholder: 'whsec_...',
      required: false,
      secret: true,
      description: 'Webhook secret configured in Razorpay Dashboard > Webhooks.',
      envVar: 'RAZORPAY_WEBHOOK_SECRET',
    },
  ],
  supportedMcpClients: ['Claude Desktop', 'Google Antigravity', 'Cursor'],
  mcpServerConfig: {
    available: true,
    isOfficialProviderServer: false,
    serverName: 'mcp-core-razorpay-adapter',
    description:
      'MCP-Core Adapter for Razorpay SDK operations with explicit user approval required for payment link creation and refunds.',
    transport: 'both',
    endpointPath: '/api/mcp/razorpay',
    stdioCommand: 'npx tsx src/mcp/stdio-cli.ts --provider=razorpay',
    supportedClients: ['Claude Desktop', 'Google Antigravity', 'Cursor'],
    requiredPermissions: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'],
    tools: [
      {
        name: 'razorpay_create_order',
        description: 'Create a Razorpay payment order (amount in smallest currency unit, e.g. paise).',
        requiresApproval: true,
        inputSchemaSummary: {
          amount: 'number (paise, e.g. 50000 for INR 500)',
          currency: 'string (default INR)',
          receipt: 'string (optional)',
        },
      },
      {
        name: 'razorpay_fetch_payment',
        description: 'Retrieve payment details by Razorpay payment ID.',
        requiresApproval: false,
        inputSchemaSummary: { paymentId: 'string (required)' },
      },
      {
        name: 'razorpay_create_payment_link',
        description: 'Generate a Razorpay payment link.',
        requiresApproval: true,
        inputSchemaSummary: { amount: 'number', currency: 'string', description: 'string' },
      },
      {
        name: 'razorpay_refund_payment',
        description: 'Issue a full or partial refund for a captured payment (requires explicit approval).',
        requiresApproval: true,
        inputSchemaSummary: { paymentId: 'string', amount: 'number (optional)' },
      },
    ],
    clientConfigExamples: {
      claudeDesktop: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-razorpay': {
              command: 'npx',
              args: ['tsx', '/path/to/mcp-core/src/mcp/stdio-cli.ts', '--provider=razorpay'],
              env: {
                RAZORPAY_KEY_ID: 'rzp_test_...',
                RAZORPAY_KEY_SECRET: '...',
              },
            },
          },
        },
        null,
        2
      ),
      antigravity: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-razorpay': {
              serverUrl: 'http://localhost:3000/api/mcp/razorpay',
            },
          },
        },
        null,
        2
      ),
      cursor: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-razorpay': {
              url: 'http://localhost:3000/api/mcp/razorpay',
            },
          },
        },
        null,
        2
      ),
    },
  },
  sdkInfo: {
    packageName: 'razorpay',
    installCommand: 'npm install razorpay',
    pythonPackage: 'razorpay',
    pythonInstallCommand: 'pip install razorpay',
    baseUrl: 'https://api.razorpay.com/v1',
    exampleRequest: `import Razorpay from 'razorpay';

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

const order = await razorpay.orders.create({
  amount: 50000, // INR 500.00 in paise
  currency: 'INR',
  receipt: 'rcpt_001',
});`,
    exampleResponse: `{
  "id": "order_EKwxwAgItmmXdp",
  "entity": "order",
  "amount": 50000,
  "currency": "INR",
  "status": "created"
}`,
  },
  manualGuide: {
    overview:
      'Implement Razorpay Checkout with server-side order creation, HMAC-SHA256 signature verification, webhook validation, and refund management.',
    prerequisites: ['Razorpay Merchant account (Test or Live mode)', 'Node.js 18+ or Python 3.9+'],
    accountSetup: [
      'Log in to https://dashboard.razorpay.com/',
      'Go to Account & Settings > API Keys and generate Test/Live Key ID and Key Secret.',
      'Configure a Webhook endpoint and copy the Webhook Secret.',
    ],
    installCommands: {
      node: 'npm install razorpay zod',
      python: 'pip install razorpay',
    },
    configurationSteps: [
      'Initialize Razorpay on the server with RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      'Create an API route to generate orders before opening Razorpay Checkout on the client.',
      'Verify razorpay_order_id + "|" + razorpay_payment_id HMAC-SHA256 signature on the server.',
      'Verify incoming webhooks using the raw request body and x-razorpay-signature header.',
    ],
    envVariables: [
      { name: 'RAZORPAY_KEY_ID', description: 'Public Key ID', example: 'rzp_test_1DP5mmOlF5G5ag' },
      { name: 'RAZORPAY_KEY_SECRET', description: 'Private Key Secret', example: 'your_secret_key' },
      { name: 'RAZORPAY_WEBHOOK_SECRET', description: 'Webhook HMAC secret', example: 'whsec_xxxx' },
    ],
    backendCodeExample: `import crypto from 'node:crypto';
import Razorpay from 'razorpay';

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

export async function createOrder(amountPaise: number, receipt: string) {
  return razorpay.orders.create({ amount: amountPaise, currency: 'INR', receipt });
}

export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(\`\${orderId}|\${paymentId}\`)
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}`,
    mcpConfigurationNotes:
      'Razorpay does not host an official MCP server. Use the MCP-Core Razorpay adapter, which enforces explicit user approval for order creation, payment links, and refunds.',
    authenticationSetup: 'HTTP Basic Auth using Key ID as username and Key Secret as password (handled by razorpay SDK).',
    testingProcedures: [
      'Use rzp_test_ credentials in development.',
      'Call razorpay.orders.all({ count: 1 }) to verify API authentication.',
      'Test webhook signature verification with crypto.createHmac("sha256", secret).',
    ],
    commonErrors: [
      {
        error: 'BAD_REQUEST_ERROR: Authentication failed',
        cause: 'Mismatched Key ID / Key Secret or using test keys against live records.',
        solution: 'Ensure Key ID and Key Secret belong to the same mode (Test or Live).',
      },
    ],
  },
  aiPromptConfig: {
    architectureNotes:
      'Create orders strictly on the backend, pass only order_id and public key_id to the frontend Checkout, and verify HMAC-SHA256 signatures server-side before fulfilling orders.',
    backendRequirements: [
      'Server endpoint for order creation using razorpay.orders.create.',
      'Server endpoint for HMAC-SHA256 payment verification using crypto.timingSafeEqual.',
      'Webhook endpoint reading raw body and verifying x-razorpay-signature.',
    ],
    securityRequirements: [
      'Never expose RAZORPAY_KEY_SECRET or RAZORPAY_WEBHOOK_SECRET to client code.',
      'Require authenticated user session and explicit approval for refunds.',
    ],
    verificationChecklist: [
      'Verify order creation returns an order_id.',
      'Verify invalid webhook signatures return HTTP 401.',
    ],
    pitfallsToAvoid: [
      'Do not trust client-side payment success callbacks without server-side HMAC verification.',
      'Remember Razorpay amounts are in paise (multiply INR by 100).',
    ],
  },
  documentationLinks: [
    { label: 'Razorpay Docs', url: 'https://razorpay.com/docs/' },
    { label: 'Razorpay Orders API', url: 'https://razorpay.com/docs/api/orders/' },
    { label: 'Razorpay Webhooks', url: 'https://razorpay.com/docs/webhooks/' },
  ],
  versionInfo: {
    integrationVersion: '1.0.0',
    sdkVersion: 'razorpay ^2.9.6',
    lastVerified: '2026-12-14',
  },
  verificationStatus: 'verified',
  sensitiveActions: ['razorpay_create_order', 'razorpay_create_payment_link', 'razorpay_refund_payment'],
};
