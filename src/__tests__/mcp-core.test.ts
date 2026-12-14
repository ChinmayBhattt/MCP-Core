import { describe, expect, it } from 'vitest';
import {
  filterIntegrations,
  getAllIntegrations,
  getIntegrationById,
} from '@/lib/integrations/registry';
import { generateIntegrationPrompt } from '@/lib/prompts/generator';
import {
  createOAuthState,
  createSessionToken,
  verifyOAuthState,
  verifySessionToken,
} from '@/lib/security/auth';
import {
  decryptSecret,
  encryptSecret,
  hashPassword,
  maskSecret,
  verifyPassword,
} from '@/lib/security/crypto';
import { createProviderMcpServer } from '@/mcp/servers';

describe('MCP-Core Integration Registry', () => {
  it('registers all 8 initial release integrations across 3 categories', () => {
    const all = getAllIntegrations();
    expect(all.length).toBe(8);
    const ids = all.map((i) => i.id).sort();
    expect(ids).toEqual([
      'antigravity',
      'claude',
      'deepseek',
      'gmail',
      'openai',
      'razorpay',
      'resend',
      'stripe',
    ]);
  });

  it('filters integrations by category and search query', () => {
    expect(filterIntegrations({ category: 'payments' }).map((i) => i.id)).toEqual([
      'razorpay',
      'stripe',
    ]);
    expect(filterIntegrations({ query: 'oauth' }).map((i) => i.id)).toContain('gmail');
  });
});

describe('Dynamic AI Prompt Generation Engine', () => {
  it('generates and validates framework-specific prompts for every provider', () => {
    for (const integration of getAllIntegrations()) {
      const result = generateIntegrationPrompt({
        integrationId: integration.id,
        framework: 'Next.js',
        language: 'TypeScript',
        databaseTech: 'PostgreSQL',
        deploymentEnv: 'Vercel',
        integrationMethod: 'Full-Stack (SDK + MCP)',
      });
      expect(result.validation.valid).toBe(true);
      expect(result.prompt).toContain(integration.providerName);
      expect(result.prompt).toContain('Inspect the existing repository');
    }
  });

  it('adapts install commands for Python FastAPI targets', () => {
    const result = generateIntegrationPrompt({
      integrationId: 'stripe',
      framework: 'FastAPI',
      language: 'Python',
      databaseTech: 'PostgreSQL',
      deploymentEnv: 'Docker',
      integrationMethod: 'SDK / API',
    });
    expect(result.prompt).toContain('pip install stripe');
    expect(result.prompt).toContain('APIRouter');
  });
});

describe('Security, Encryption & Auth', () => {
  it('encrypts and decrypts secrets with AES-256-GCM and masks previews', () => {
    const secret = 'sk_test_51ExampleSecretKeyValue9876';
    const encrypted = encryptSecret(secret);
    expect(encrypted.encryptedValue).not.toContain('sk_test');
    expect(decryptSecret(encrypted)).toBe(secret);
    expect(maskSecret(secret)).toBe('sk_t••••9876');
  });

  it('hashes and verifies passwords with scrypt', () => {
    const hash = hashPassword('StrongPassword123!');
    expect(verifyPassword('StrongPassword123!', hash)).toBe(true);
    expect(verifyPassword('WrongPassword', hash)).toBe(false);
  });

  it('creates and verifies signed session tokens and rejects tampering', () => {
    const token = createSessionToken({
      userId: 'user-1',
      email: 'dev@example.com',
      name: 'Dev',
      role: 'developer',
    });
    const verified = verifySessionToken(token);
    expect(verified?.userId).toBe('user-1');
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
  });

  it('creates and verifies OAuth CSRF state tokens', () => {
    const state = createOAuthState('user-1', 'gmail', 'my-app');
    const verified = verifyOAuthState(state);
    expect(verified).toEqual({ userId: 'user-1', provider: 'gmail', appName: 'my-app' });
  });
});

describe('Official MCP SDK Server Factory', () => {
  it('instantiates an McpServer for every registered provider', () => {
    for (const integration of getAllIntegrations()) {
      const def = getIntegrationById(integration.id);
      expect(def).toBeDefined();
      const server = createProviderMcpServer(integration.id, { secrets: {} });
      expect(server).toBeDefined();
    }
  });
});
