import type { IntegrationDefinition } from '../types';

export const stripeIntegration: IntegrationDefinition = {
  id: 'stripe',
  providerName: 'Stripe',
  tagline: 'PaymentIntents, Checkout Sessions, Payment Links, refunds, and webhook verification',
  category: 'payments',
  categoryLabel: 'Payments & Financial',
  description:
    'Integrate Stripe payments with the official stripe SDK for PaymentIntents, payment status verification, webhook signature verification, transaction retrieval, refunds, and Payment Links.',
  integrationType: 'payments',
  supportedCapabilities: [
    'PaymentIntent & Checkout Session creation',
    'Payment status verification',
    'Webhook signature verification (stripe.webhooks.constructEvent)',
    'Transaction & charge retrieval',
    'Refund operations (approval-gated)',
    'Payment Links generation',
    'Test (sk_test_) & Live (sk_live_) environment configuration',
  ],
  authMethod: 'api_key',
  requiredCredentials: [
    {
      keyName: 'STRIPE_SECRET_KEY',
      label: 'Stripe Secret Key',
      placeholder: 'sk_test_...',
      required: true,
      secret: true,
      description: 'Secret key from Stripe Dashboard (sk_test_ for test mode, sk_live_ for production).',
      envVar: 'STRIPE_SECRET_KEY',
    },
    {
      keyName: 'STRIPE_WEBHOOK_SECRET',
      label: 'Stripe Webhook Signing Secret',
      placeholder: 'whsec_...',
      required: false,
      secret: true,
      description: 'Signing secret from Stripe Webhooks or `stripe listen` CLI.',
      envVar: 'STRIPE_WEBHOOK_SECRET',
    },
  ],
  supportedMcpClients: ['Claude Desktop', 'Google Antigravity', 'Cursor'],
  mcpServerConfig: {
    available: true,
    isOfficialProviderServer: false,
    serverName: 'mcp-core-stripe-adapter',
    description:
      'MCP-Core Adapter for Stripe SDK operations (plus guidance for Stripe’s official @stripe/mcp toolkit). Payment creation and refunds require explicit approval.',
    transport: 'both',
    endpointPath: '/api/mcp/stripe',
    stdioCommand: 'npx tsx src/mcp/stdio-cli.ts --provider=stripe',
    supportedClients: ['Claude Desktop', 'Google Antigravity', 'Cursor'],
    requiredPermissions: ['STRIPE_SECRET_KEY'],
    tools: [
      {
        name: 'stripe_create_payment_intent',
        description: 'Create a Stripe PaymentIntent (amount in smallest currency unit, e.g. cents).',
        requiresApproval: true,
        inputSchemaSummary: { amount: 'number (cents)', currency: 'string (default usd)' },
      },
      {
        name: 'stripe_retrieve_payment_intent',
        description: 'Retrieve status and details of a PaymentIntent by ID.',
        requiresApproval: false,
        inputSchemaSummary: { paymentIntentId: 'string (pi_...)' },
      },
      {
        name: 'stripe_create_refund',
        description: 'Create a refund for a PaymentIntent (requires explicit approval).',
        requiresApproval: true,
        inputSchemaSummary: { paymentIntentId: 'string', amount: 'number (optional)' },
      },
      {
        name: 'stripe_list_transactions',
        description: 'List recent PaymentIntents / transactions.',
        requiresApproval: false,
        inputSchemaSummary: { limit: 'number (optional, max 25)' },
      },
    ],
    clientConfigExamples: {
      claudeDesktop: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-stripe': {
              command: 'npx',
              args: ['tsx', '/path/to/mcp-core/src/mcp/stdio-cli.ts', '--provider=stripe'],
              env: { STRIPE_SECRET_KEY: 'sk_test_...' },
            },
          },
        },
        null,
        2
      ),
      antigravity: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-stripe': {
              serverUrl: 'http://localhost:3000/api/mcp/stripe',
            },
          },
        },
        null,
        2
      ),
      cursor: JSON.stringify(
        {
          mcpServers: {
            'mcp-core-stripe': {
              url: 'http://localhost:3000/api/mcp/stripe',
            },
          },
        },
        null,
        2
      ),
    },
  },
  sdkInfo: {
    packageName: 'stripe',
    installCommand: 'npm install stripe',
    pythonPackage: 'stripe',
    pythonInstallCommand: 'pip install stripe',
    baseUrl: 'https://api.stripe.com/v1',
    exampleRequest: `import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

const intent = await stripe.paymentIntents.create({
  amount: 2000, // $20.00 USD
  currency: 'usd',
  automatic_payment_methods: { enabled: true },
});`,
    exampleResponse: `{
  "id": "pi_3Qx...",
  "object": "payment_intent",
  "amount": 2000,
  "currency": "usd",
  "status": "requires_payment_method"
}`,
  },
  manualGuide: {
    overview:
      'Integrate Stripe with server-side PaymentIntents/Checkout Sessions, webhook verification via stripe.webhooks.constructEvent, and refund controls.',
    prerequisites: ['Stripe account (Test mode available immediately)', 'Node.js 18+ or Python 3.9+'],
    accountSetup: [
      'Sign in at https://dashboard.stripe.com/',
      'Copy your Test Secret Key (sk_test_...) from Developers > API keys.',
      'Set up a Webhook endpoint and copy the whsec_... signing secret.',
    ],
    installCommands: {
      node: 'npm install stripe zod',
      python: 'pip install stripe',
    },
    configurationSteps: [
      'Instantiate Stripe(process.env.STRIPE_SECRET_KEY!) in a server-only module.',
      'Use req.text() (raw body) in Next.js App Router webhook routes before calling stripe.webhooks.constructEvent.',
      'Gate refund operations behind authenticated admin/user approval.',
    ],
    envVariables: [
      { name: 'STRIPE_SECRET_KEY', description: 'Stripe Secret API Key', example: 'sk_test_51...' },
      { name: 'STRIPE_WEBHOOK_SECRET', description: 'Webhook endpoint signing secret', example: 'whsec_...' },
    ],
    backendCodeExample: `import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function verifyStripeWebhook(rawBody: string, signature: string) {
  return stripe.webhooks.constructEvent(
    rawBody,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET!
  );
}`,
    mcpConfigurationNotes:
      'Stripe also publishes an official @stripe/mcp package; MCP-Core provides a unified Streamable HTTP & stdio adapter with approval gates.',
    authenticationSetup: 'Bearer authentication via STRIPE_SECRET_KEY handled by the official stripe SDK.',
    testingProcedures: [
      'Call stripe.balance.retrieve() to verify key validity without creating charges.',
      'Use `stripe listen --forward-to localhost:3000/api/webhooks/stripe` to test webhook signature verification locally.',
    ],
    commonErrors: [
      {
        error: 'StripeSignatureVerificationError',
        cause: 'Body was parsed as JSON before passing to constructEvent.',
        solution: 'Always pass the exact raw request string/Buffer from await request.text().',
      },
    ],
  },
  aiPromptConfig: {
    architectureNotes:
      'Keep STRIPE_SECRET_KEY strictly server-side. Use raw request body for webhook signature verification and idempotency keys for payment creation.',
    backendRequirements: [
      'Create PaymentIntent or Checkout Session on the server.',
      'Verify webhooks with stripe.webhooks.constructEvent(rawBody, sig, STRIPE_WEBHOOK_SECRET).',
    ],
    securityRequirements: [
      'Never expose secret keys to the frontend.',
      'Require authentication and explicit confirmation before issuing refunds.',
    ],
    verificationChecklist: [
      'Confirm stripe.balance.retrieve() succeeds.',
      'Confirm webhook route rejects missing/invalid stripe-signature headers with 400/401.',
    ],
    pitfallsToAvoid: ['Never parse webhook JSON before signature verification.'],
  },
  documentationLinks: [
    { label: 'Stripe Docs', url: 'https://docs.stripe.com/' },
    { label: 'Stripe Webhooks', url: 'https://docs.stripe.com/webhooks' },
  ],
  versionInfo: {
    integrationVersion: '1.0.0',
    sdkVersion: 'stripe ^18.2.1',
    lastVerified: '2026-12-14',
  },
  verificationStatus: 'verified',
  sensitiveActions: ['stripe_create_payment_intent', 'stripe_create_refund'],
};
