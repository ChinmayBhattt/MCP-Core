import crypto from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { google } from 'googleapis';
import OpenAI from 'openai';
import Razorpay from 'razorpay';
import { Resend } from 'resend';
import Stripe from 'stripe';
import { z } from 'zod';
import { recordIntegrationLog } from '@/lib/db/store';

export interface McpRuntimeCredentials {
  userId?: string;
  userIntegrationId?: string;
  secrets: Record<string, string>;
  oauth?: {
    accessToken: string;
    refreshToken: string | null;
  } | null;
}

function getSecret(creds: McpRuntimeCredentials, key: string): string | undefined {
  return creds.secrets[key] || process.env[key];
}

async function logToolExecution(
  creds: McpRuntimeCredentials,
  integrationId: string,
  action: string,
  status: 'success' | 'error' | 'pending_approval',
  startMs: number,
  errorMessage?: string
) {
  if (!creds.userId) return;
  await recordIntegrationLog({
    userId: creds.userId,
    userIntegrationId: creds.userIntegrationId,
    integrationId,
    action,
    status,
    requestId: crypto.randomUUID(),
    durationMs: Date.now() - startMs,
    errorMessage: errorMessage ?? null,
  });
}

function approvalGateResponse(toolName: string, summary: Record<string, unknown>) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(
          {
            status: 'approval_required',
            tool: toolName,
            message:
              'This sensitive operation requires explicit user approval. Re-invoke with approved: true after user confirmation.',
            pendingAction: summary,
          },
          null,
          2
        ),
      },
    ],
  };
}

function missingCredResponse(envVar: string) {
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: `Missing required credential: ${envVar}. Configure it in MCP-Core Workspace or environment variables.`,
      },
    ],
  };
}

export function createProviderMcpServer(
  providerId: string,
  creds: McpRuntimeCredentials = { secrets: {} }
): McpServer {
  const server = new McpServer({
    name: `mcp-core-${providerId}`,
    version: '1.0.0',
  });

  switch (providerId) {
    case 'claude': {
      server.tool(
        'claude_create_message',
        'Send a prompt to Anthropic Claude Messages API and return the response.',
        {
          prompt: z.string().min(1).max(16000),
          model: z.string().default('claude-sonnet-4-20250514'),
          maxTokens: z.number().int().min(1).max(4096).default(1024),
        },
        async ({ prompt, model, maxTokens }) => {
          const start = Date.now();
          const apiKey = getSecret(creds, 'ANTHROPIC_API_KEY');
          if (!apiKey) return missingCredResponse('ANTHROPIC_API_KEY');
          try {
            const client = new Anthropic({ apiKey });
            const msg = await client.messages.create({
              model,
              max_tokens: maxTokens,
              messages: [{ role: 'user', content: prompt }],
            });
            await logToolExecution(creds, 'claude', 'claude_create_message', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(msg, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Anthropic API error';
            await logToolExecution(creds, 'claude', 'claude_create_message', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );

      server.tool(
        'claude_list_models',
        'List available Anthropic Claude models.',
        {},
        async () => {
          const start = Date.now();
          const apiKey = getSecret(creds, 'ANTHROPIC_API_KEY');
          if (!apiKey) return missingCredResponse('ANTHROPIC_API_KEY');
          try {
            const client = new Anthropic({ apiKey });
            const models = await client.models.list({ limit: 20 });
            await logToolExecution(creds, 'claude', 'claude_list_models', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(models.data, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Anthropic API error';
            await logToolExecution(creds, 'claude', 'claude_list_models', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );
      break;
    }

    case 'antigravity': {
      server.tool(
        'antigravity_validate_mcp_config',
        'Validate a Google Antigravity mcp_config.json payload.',
        {
          configJson: z.string().min(2),
        },
        async ({ configJson }) => {
          const start = Date.now();
          try {
            const parsed = JSON.parse(configJson) as { mcpServers?: Record<string, unknown> };
            if (!parsed.mcpServers || typeof parsed.mcpServers !== 'object') {
              throw new Error('Root object must contain an "mcpServers" object.');
            }
            await logToolExecution(creds, 'antigravity', 'antigravity_validate_mcp_config', 'success', start);
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(
                    { valid: true, serverCount: Object.keys(parsed.mcpServers).length },
                    null,
                    2
                  ),
                },
              ],
            };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Invalid JSON';
            await logToolExecution(creds, 'antigravity', 'antigravity_validate_mcp_config', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );

      server.tool(
        'antigravity_generate_skill_stub',
        'Generate a compliant SKILL.md template for .agents/skills/ in a repository.',
        {
          skillName: z.string().min(1).regex(/^[a-z0-9-]+$/),
          description: z.string().min(5),
        },
        async ({ skillName, description }) => {
          const start = Date.now();
          const content = `---\nname: ${skillName}\ndescription: ${description}\n---\n\n# ${skillName}\n\n## Instructions\n1. Inspect the repository first.\n2. Follow project conventions.\n`;
          await logToolExecution(creds, 'antigravity', 'antigravity_generate_skill_stub', 'success', start);
          return { content: [{ type: 'text', text: content }] };
        }
      );
      break;
    }

    case 'openai': {
      server.tool(
        'openai_chat_completion',
        'Execute a chat completion using the official OpenAI SDK.',
        {
          prompt: z.string().min(1).max(16000),
          model: z.string().default('gpt-4o-mini'),
        },
        async ({ prompt, model }) => {
          const start = Date.now();
          const apiKey = getSecret(creds, 'OPENAI_API_KEY');
          if (!apiKey) return missingCredResponse('OPENAI_API_KEY');
          try {
            const client = new OpenAI({ apiKey });
            const completion = await client.chat.completions.create({
              model,
              messages: [{ role: 'user', content: prompt }],
            });
            await logToolExecution(creds, 'openai', 'openai_chat_completion', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(completion, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'OpenAI API error';
            await logToolExecution(creds, 'openai', 'openai_chat_completion', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );

      server.tool('openai_list_models', 'List available OpenAI models.', {}, async () => {
        const start = Date.now();
        const apiKey = getSecret(creds, 'OPENAI_API_KEY');
        if (!apiKey) return missingCredResponse('OPENAI_API_KEY');
        try {
          const client = new OpenAI({ apiKey });
          const list = await client.models.list();
          await logToolExecution(creds, 'openai', 'openai_list_models', 'success', start);
          return { content: [{ type: 'text', text: JSON.stringify(list.data.slice(0, 20), null, 2) }] };
        } catch (err) {
          const message = err instanceof Error ? err.message : 'OpenAI API error';
          await logToolExecution(creds, 'openai', 'openai_list_models', 'error', start, message);
          return { isError: true, content: [{ type: 'text', text: message }] };
        }
      });
      break;
    }

    case 'deepseek': {
      server.tool(
        'deepseek_chat_completion',
        'Run a prompt against DeepSeek (deepseek-chat or deepseek-reasoner).',
        {
          prompt: z.string().min(1).max(16000),
          model: z.enum(['deepseek-chat', 'deepseek-reasoner']).default('deepseek-chat'),
        },
        async ({ prompt, model }) => {
          const start = Date.now();
          const apiKey = getSecret(creds, 'DEEPSEEK_API_KEY');
          if (!apiKey) return missingCredResponse('DEEPSEEK_API_KEY');
          try {
            const client = new OpenAI({ apiKey, baseURL: 'https://api.deepseek.com' });
            const completion = await client.chat.completions.create({
              model,
              messages: [{ role: 'user', content: prompt }],
            });
            await logToolExecution(creds, 'deepseek', 'deepseek_chat_completion', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(completion, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'DeepSeek API error';
            await logToolExecution(creds, 'deepseek', 'deepseek_chat_completion', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );
      break;
    }

    case 'razorpay': {
      server.tool(
        'razorpay_create_order',
        'Create a Razorpay payment order (requires explicit approval).',
        {
          amount: z.number().int().positive(),
          currency: z.string().default('INR'),
          receipt: z.string().optional(),
          approved: z.boolean().default(false),
        },
        async ({ amount, currency, receipt, approved }) => {
          const start = Date.now();
          if (!approved) {
            await logToolExecution(creds, 'razorpay', 'razorpay_create_order', 'pending_approval', start);
            return approvalGateResponse('razorpay_create_order', { amount, currency, receipt });
          }
          const keyId = getSecret(creds, 'RAZORPAY_KEY_ID');
          const keySecret = getSecret(creds, 'RAZORPAY_KEY_SECRET');
          if (!keyId || !keySecret) return missingCredResponse('RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET');
          try {
            const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
            const order = await rzp.orders.create({ amount, currency, receipt });
            await logToolExecution(creds, 'razorpay', 'razorpay_create_order', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(order, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Razorpay error';
            await logToolExecution(creds, 'razorpay', 'razorpay_create_order', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );

      server.tool(
        'razorpay_fetch_payment',
        'Retrieve Razorpay payment details by payment ID.',
        { paymentId: z.string().min(1) },
        async ({ paymentId }) => {
          const start = Date.now();
          const keyId = getSecret(creds, 'RAZORPAY_KEY_ID');
          const keySecret = getSecret(creds, 'RAZORPAY_KEY_SECRET');
          if (!keyId || !keySecret) return missingCredResponse('RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET');
          try {
            const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
            const payment = await rzp.payments.fetch(paymentId);
            await logToolExecution(creds, 'razorpay', 'razorpay_fetch_payment', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(payment, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Razorpay error';
            await logToolExecution(creds, 'razorpay', 'razorpay_fetch_payment', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );

      server.tool(
        'razorpay_refund_payment',
        'Issue a Razorpay refund (requires explicit approval).',
        {
          paymentId: z.string().min(1),
          amount: z.number().int().positive().optional(),
          approved: z.boolean().default(false),
        },
        async ({ paymentId, amount, approved }) => {
          const start = Date.now();
          if (!approved) {
            await logToolExecution(creds, 'razorpay', 'razorpay_refund_payment', 'pending_approval', start);
            return approvalGateResponse('razorpay_refund_payment', { paymentId, amount });
          }
          const keyId = getSecret(creds, 'RAZORPAY_KEY_ID');
          const keySecret = getSecret(creds, 'RAZORPAY_KEY_SECRET');
          if (!keyId || !keySecret) return missingCredResponse('RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET');
          try {
            const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
            const refund = await rzp.payments.refund(paymentId, amount ? { amount } : {});
            await logToolExecution(creds, 'razorpay', 'razorpay_refund_payment', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(refund, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Razorpay error';
            await logToolExecution(creds, 'razorpay', 'razorpay_refund_payment', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );
      break;
    }

    case 'stripe': {
      server.tool(
        'stripe_create_payment_intent',
        'Create a Stripe PaymentIntent (requires explicit approval).',
        {
          amount: z.number().int().positive(),
          currency: z.string().default('usd'),
          approved: z.boolean().default(false),
        },
        async ({ amount, currency, approved }) => {
          const start = Date.now();
          if (!approved) {
            await logToolExecution(creds, 'stripe', 'stripe_create_payment_intent', 'pending_approval', start);
            return approvalGateResponse('stripe_create_payment_intent', { amount, currency });
          }
          const apiKey = getSecret(creds, 'STRIPE_SECRET_KEY');
          if (!apiKey) return missingCredResponse('STRIPE_SECRET_KEY');
          try {
            const stripe = new Stripe(apiKey);
            const intent = await stripe.paymentIntents.create({
              amount,
              currency,
              automatic_payment_methods: { enabled: true },
            });
            await logToolExecution(creds, 'stripe', 'stripe_create_payment_intent', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(intent, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Stripe error';
            await logToolExecution(creds, 'stripe', 'stripe_create_payment_intent', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );

      server.tool(
        'stripe_retrieve_payment_intent',
        'Retrieve a Stripe PaymentIntent by ID.',
        { paymentIntentId: z.string().min(1) },
        async ({ paymentIntentId }) => {
          const start = Date.now();
          const apiKey = getSecret(creds, 'STRIPE_SECRET_KEY');
          if (!apiKey) return missingCredResponse('STRIPE_SECRET_KEY');
          try {
            const stripe = new Stripe(apiKey);
            const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
            await logToolExecution(creds, 'stripe', 'stripe_retrieve_payment_intent', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(intent, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Stripe error';
            await logToolExecution(creds, 'stripe', 'stripe_retrieve_payment_intent', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );

      server.tool(
        'stripe_list_transactions',
        'List recent Stripe PaymentIntents.',
        { limit: z.number().int().min(1).max(25).default(10) },
        async ({ limit }) => {
          const start = Date.now();
          const apiKey = getSecret(creds, 'STRIPE_SECRET_KEY');
          if (!apiKey) return missingCredResponse('STRIPE_SECRET_KEY');
          try {
            const stripe = new Stripe(apiKey);
            const list = await stripe.paymentIntents.list({ limit });
            await logToolExecution(creds, 'stripe', 'stripe_list_transactions', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(list.data, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Stripe error';
            await logToolExecution(creds, 'stripe', 'stripe_list_transactions', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );

      server.tool(
        'stripe_create_refund',
        'Create a refund for a Stripe PaymentIntent (requires explicit approval).',
        {
          paymentIntentId: z.string().min(1),
          amount: z.number().int().positive().optional(),
          approved: z.boolean().default(false),
        },
        async ({ paymentIntentId, amount, approved }) => {
          const start = Date.now();
          if (!approved) {
            await logToolExecution(creds, 'stripe', 'stripe_create_refund', 'pending_approval', start);
            return approvalGateResponse('stripe_create_refund', { paymentIntentId, amount });
          }
          const apiKey = getSecret(creds, 'STRIPE_SECRET_KEY');
          if (!apiKey) return missingCredResponse('STRIPE_SECRET_KEY');
          try {
            const stripe = new Stripe(apiKey);
            const refund = await stripe.refunds.create({
              payment_intent: paymentIntentId,
              ...(amount ? { amount } : {}),
            });
            await logToolExecution(creds, 'stripe', 'stripe_create_refund', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(refund, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Stripe error';
            await logToolExecution(creds, 'stripe', 'stripe_create_refund', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );
      break;
    }

    case 'gmail': {
      server.tool(
        'gmail_search_messages',
        'Search Gmail messages using Gmail query syntax.',
        {
          query: z.string().default('in:inbox'),
          maxResults: z.number().int().min(1).max(25).default(10),
        },
        async ({ query, maxResults }) => {
          const start = Date.now();
          if (!creds.oauth?.accessToken) {
            return missingCredResponse('Gmail OAuth 2.0 connection');
          }
          try {
            const auth = new google.auth.OAuth2(
              process.env.GOOGLE_CLIENT_ID,
              process.env.GOOGLE_CLIENT_SECRET
            );
            auth.setCredentials({
              access_token: creds.oauth.accessToken,
              refresh_token: creds.oauth.refreshToken ?? undefined,
            });
            const gmail = google.gmail({ version: 'v1', auth });
            const res = await gmail.users.messages.list({ userId: 'me', q: query, maxResults });
            await logToolExecution(creds, 'gmail', 'gmail_search_messages', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(res.data, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Gmail API error';
            await logToolExecution(creds, 'gmail', 'gmail_search_messages', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );

      server.tool(
        'gmail_send_message',
        'Send an email via Gmail API (requires explicit approval).',
        {
          to: z.string().email(),
          subject: z.string().min(1),
          body: z.string().min(1),
          approved: z.boolean().default(false),
        },
        async ({ to, subject, body, approved }) => {
          const start = Date.now();
          if (!approved) {
            await logToolExecution(creds, 'gmail', 'gmail_send_message', 'pending_approval', start);
            return approvalGateResponse('gmail_send_message', { to, subject });
          }
          if (!creds.oauth?.accessToken) {
            return missingCredResponse('Gmail OAuth 2.0 connection');
          }
          try {
            const auth = new google.auth.OAuth2(
              process.env.GOOGLE_CLIENT_ID,
              process.env.GOOGLE_CLIENT_SECRET
            );
            auth.setCredentials({
              access_token: creds.oauth.accessToken,
              refresh_token: creds.oauth.refreshToken ?? undefined,
            });
            const gmail = google.gmail({ version: 'v1', auth });
            const raw = Buffer.from(
              `To: ${to}\r\nSubject: ${subject}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${body}`
            ).toString('base64url');
            const res = await gmail.users.messages.send({
              userId: 'me',
              requestBody: { raw },
            });
            await logToolExecution(creds, 'gmail', 'gmail_send_message', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(res.data, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Gmail API error';
            await logToolExecution(creds, 'gmail', 'gmail_send_message', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );
      break;
    }

    case 'resend': {
      server.tool(
        'resend_send_email',
        'Send a transactional email via Resend (requires explicit approval).',
        {
          from: z.string().min(3),
          to: z.string().email(),
          subject: z.string().min(1),
          html: z.string().min(1),
          approved: z.boolean().default(false),
        },
        async ({ from, to, subject, html, approved }) => {
          const start = Date.now();
          if (!approved) {
            await logToolExecution(creds, 'resend', 'resend_send_email', 'pending_approval', start);
            return approvalGateResponse('resend_send_email', { from, to, subject });
          }
          const apiKey = getSecret(creds, 'RESEND_API_KEY');
          if (!apiKey) return missingCredResponse('RESEND_API_KEY');
          try {
            const resend = new Resend(apiKey);
            const { data, error } = await resend.emails.send({ from, to: [to], subject, html });
            if (error) throw new Error(error.message);
            await logToolExecution(creds, 'resend', 'resend_send_email', 'success', start);
            return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Resend API error';
            await logToolExecution(creds, 'resend', 'resend_send_email', 'error', start, message);
            return { isError: true, content: [{ type: 'text', text: message }] };
          }
        }
      );

      server.tool('resend_list_domains', 'List verified Resend domains.', {}, async () => {
        const start = Date.now();
        const apiKey = getSecret(creds, 'RESEND_API_KEY');
        if (!apiKey) return missingCredResponse('RESEND_API_KEY');
        try {
          const resend = new Resend(apiKey);
          const { data, error } = await resend.domains.list();
          if (error) throw new Error(error.message);
          await logToolExecution(creds, 'resend', 'resend_list_domains', 'success', start);
          return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Resend API error';
          await logToolExecution(creds, 'resend', 'resend_list_domains', 'error', start, message);
          return { isError: true, content: [{ type: 'text', text: message }] };
        }
      });
      break;
    }

    default:
      throw new Error(`Unsupported MCP provider: ${providerId}`);
  }

  return server;
}
