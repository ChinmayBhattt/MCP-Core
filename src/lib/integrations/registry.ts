import type { IntegrationCategoryId } from '@/lib/db/types';
import type { IntegrationDefinition } from './types';
import { claudeIntegration } from './providers/claude';
import { antigravityIntegration } from './providers/antigravity';
import { openaiIntegration } from './providers/openai';
import { deepseekIntegration } from './providers/deepseek';
import { razorpayIntegration } from './providers/razorpay';
import { stripeIntegration } from './providers/stripe';
import { gmailIntegration } from './providers/gmail';
import { resendIntegration } from './providers/resend';

export interface IntegrationCategoryMeta {
  id: IntegrationCategoryId;
  name: string;
  description: string;
}

export const INTEGRATION_CATEGORIES: IntegrationCategoryMeta[] = [
  {
    id: 'ai-platforms',
    name: 'AI Models & AI Coding Platforms',
    description: 'Model APIs, structured tool calling, and MCP developer workflows.',
  },
  {
    id: 'payments',
    name: 'Payments & Financial',
    description: 'Checkout orders, payment verification, webhooks, links, and refunds.',
  },
  {
    id: 'email',
    name: 'Email Integrations',
    description: 'OAuth 2.0 mailbox access and API-key transactional email delivery.',
  },
];

const INTEGRATIONS_LIST: IntegrationDefinition[] = [
  claudeIntegration,
  antigravityIntegration,
  openaiIntegration,
  deepseekIntegration,
  razorpayIntegration,
  stripeIntegration,
  gmailIntegration,
  resendIntegration,
];

const INTEGRATION_MAP = new Map<string, IntegrationDefinition>(
  INTEGRATIONS_LIST.map((item) => [item.id, item])
);

export function getAllIntegrations(): IntegrationDefinition[] {
  return INTEGRATIONS_LIST;
}

export function getIntegrationById(id: string): IntegrationDefinition | undefined {
  return INTEGRATION_MAP.get(id);
}

export function filterIntegrations(options: {
  category?: IntegrationCategoryId | 'all';
  query?: string;
}): IntegrationDefinition[] {
  const { category = 'all', query = '' } = options;
  const q = query.trim().toLowerCase();

  return INTEGRATIONS_LIST.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false;
    }
    if (!q) return true;
    return (
      item.providerName.toLowerCase().includes(q) ||
      item.tagline.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.supportedCapabilities.some((cap) => cap.toLowerCase().includes(q))
    );
  });
}
