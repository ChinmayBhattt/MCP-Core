import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { decryptSecret, encryptSecret, maskSecret } from '@/lib/security/crypto';
import type {
  DbApiCredential,
  DbAuditLog,
  DbIntegrationLog,
  DbIntegrationPrompt,
  DbIntegrationUsage,
  DbOAuthConnection,
  DbUser,
  DbUserIntegration,
  DbWebhookEvent,
  EnvironmentType,
  UserIntegrationStatus,
} from './types';

interface LocalStoreData {
  users: DbUser[];
  userIntegrations: DbUserIntegration[];
  apiCredentials: DbApiCredential[];
  oauthConnections: DbOAuthConnection[];
  integrationPrompts: DbIntegrationPrompt[];
  integrationLogs: DbIntegrationLog[];
  integrationUsage: DbIntegrationUsage[];
  webhooks: DbWebhookEvent[];
  auditLogs: DbAuditLog[];
}

const DATA_DIR = path.join(process.cwd(), '.mcp-core-data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

let pgPool: Pool | null = null;

export function getStorageMode(): 'postgresql' | 'local-encrypted-store' {
  return process.env.DATABASE_URL ? 'postgresql' : 'local-encrypted-store';
}

export function getPgPool(): Pool | null {
  if (!process.env.DATABASE_URL) return null;
  if (!pgPool) {
    pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      ssl: process.env.DATABASE_URL.includes('supabase') ? { rejectUnauthorized: false } : undefined,
    });
  }
  return pgPool;
}

function readLocalStore(): LocalStoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: LocalStoreData = {
      users: [],
      userIntegrations: [],
      apiCredentials: [],
      oauthConnections: [],
      integrationPrompts: [],
      integrationLogs: [],
      integrationUsage: [],
      webhooks: [],
      auditLogs: [],
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  const raw = fs.readFileSync(STORE_PATH, 'utf8');
  return JSON.parse(raw) as LocalStoreData;
}

function writeLocalStore(data: LocalStoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

export async function findUserByEmail(email: string): Promise<DbUser | null> {
  const normalized = email.trim().toLowerCase();
  const pool = getPgPool();
  if (pool) {
    const res = await pool.query(
      'SELECT id, email, name, password_hash as "passwordHash", role, created_at as "createdAt", updated_at as "updatedAt" FROM users WHERE email = $1 LIMIT 1',
      [normalized]
    );
    return res.rows[0] ?? null;
  }
  const store = readLocalStore();
  return store.users.find((u) => u.email === normalized) ?? null;
}

export async function findUserById(id: string): Promise<DbUser | null> {
  const pool = getPgPool();
  if (pool) {
    const res = await pool.query(
      'SELECT id, email, name, password_hash as "passwordHash", role, created_at as "createdAt", updated_at as "updatedAt" FROM users WHERE id = $1 LIMIT 1',
      [id]
    );
    return res.rows[0] ?? null;
  }
  const store = readLocalStore();
  return store.users.find((u) => u.id === id) ?? null;
}

export async function createUser(input: {
  email: string;
  name: string;
  passwordHash: string;
  role?: 'developer' | 'admin';
}): Promise<DbUser> {
  const normalized = input.email.trim().toLowerCase();
  const now = new Date().toISOString();
  const pool = getPgPool();
  if (pool) {
    const res = await pool.query(
      'INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, email, name, password_hash as "passwordHash", role, created_at as "createdAt", updated_at as "updatedAt"',
      [normalized, input.name.trim(), input.passwordHash, input.role ?? 'developer']
    );
    return res.rows[0];
  }
  const store = readLocalStore();
  const user: DbUser = {
    id: crypto.randomUUID(),
    email: normalized,
    name: input.name.trim(),
    passwordHash: input.passwordHash,
    role: input.role ?? 'developer',
    createdAt: now,
    updatedAt: now,
  };
  store.users.push(user);
  writeLocalStore(store);
  return user;
}

export async function listUserIntegrations(userId: string): Promise<DbUserIntegration[]> {
  const pool = getPgPool();
  if (pool) {
    const res = await pool.query(
      `SELECT id, user_id as "userId", integration_id as "integrationId", app_name as "appName",
              environment, status, last_tested_at as "lastTestedAt", last_error as "lastError",
              metadata, created_at as "createdAt", updated_at as "updatedAt"
       FROM user_integrations WHERE user_id = $1 ORDER BY updated_at DESC`,
      [userId]
    );
    return res.rows;
  }
  const store = readLocalStore();
  return store.userIntegrations
    .filter((ui) => ui.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function upsertUserIntegration(input: {
  userId: string;
  integrationId: string;
  appName: string;
  environment: EnvironmentType;
  status: UserIntegrationStatus;
  lastTestedAt?: string | null;
  lastError?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<DbUserIntegration> {
  const now = new Date().toISOString();
  const pool = getPgPool();
  if (pool) {
    const res = await pool.query(
      `INSERT INTO user_integrations (user_id, integration_id, app_name, environment, status, last_tested_at, last_error, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (user_id, integration_id, app_name, environment)
       DO UPDATE SET status = EXCLUDED.status,
                     last_tested_at = COALESCE(EXCLUDED.last_tested_at, user_integrations.last_tested_at),
                     last_error = EXCLUDED.last_error,
                     metadata = user_integrations.metadata || EXCLUDED.metadata,
                     updated_at = NOW()
       RETURNING id, user_id as "userId", integration_id as "integrationId", app_name as "appName",
                 environment, status, last_tested_at as "lastTestedAt", last_error as "lastError",
                 metadata, created_at as "createdAt", updated_at as "updatedAt"`,
      [
        input.userId,
        input.integrationId,
        input.appName,
        input.environment,
        input.status,
        input.lastTestedAt ?? null,
        input.lastError ?? null,
        JSON.stringify(input.metadata ?? {}),
      ]
    );
    return res.rows[0];
  }
  const store = readLocalStore();
  const idx = store.userIntegrations.findIndex(
    (ui) =>
      ui.userId === input.userId &&
      ui.integrationId === input.integrationId &&
      ui.appName === input.appName &&
      ui.environment === input.environment
  );
  if (idx >= 0) {
    const existing = store.userIntegrations[idx];
    const updated: DbUserIntegration = {
      ...existing,
      status: input.status,
      lastTestedAt: input.lastTestedAt !== undefined ? input.lastTestedAt : existing.lastTestedAt,
      lastError: input.lastError !== undefined ? input.lastError : existing.lastError,
      metadata: { ...existing.metadata, ...(input.metadata ?? {}) },
      updatedAt: now,
    };
    store.userIntegrations[idx] = updated;
    writeLocalStore(store);
    return updated;
  }
  const created: DbUserIntegration = {
    id: crypto.randomUUID(),
    userId: input.userId,
    integrationId: input.integrationId,
    appName: input.appName,
    environment: input.environment,
    status: input.status,
    lastTestedAt: input.lastTestedAt ?? null,
    lastError: input.lastError ?? null,
    metadata: input.metadata ?? {},
    createdAt: now,
    updatedAt: now,
  };
  store.userIntegrations.push(created);
  writeLocalStore(store);
  return created;
}

export async function disconnectUserIntegration(userId: string, userIntegrationId: string): Promise<boolean> {
  const pool = getPgPool();
  if (pool) {
    const res = await pool.query(
      `UPDATE user_integrations SET status = 'disconnected', updated_at = NOW()
       WHERE id = $1 AND user_id = $2 RETURNING id`,
      [userIntegrationId, userId]
    );
    await pool.query('DELETE FROM api_credentials WHERE user_integration_id = $1 AND user_id = $2', [
      userIntegrationId,
      userId,
    ]);
    await pool.query(
      'UPDATE oauth_connections SET revoked_at = NOW() WHERE user_integration_id = $1 AND user_id = $2',
      [userIntegrationId, userId]
    );
    return (res.rowCount ?? 0) > 0;
  }
  const store = readLocalStore();
  const target = store.userIntegrations.find(
    (ui) => ui.id === userIntegrationId && ui.userId === userId
  );
  if (!target) return false;
  target.status = 'disconnected';
  target.updatedAt = new Date().toISOString();
  store.apiCredentials = store.apiCredentials.filter(
    (c) => !(c.userIntegrationId === userIntegrationId && c.userId === userId)
  );
  store.oauthConnections = store.oauthConnections.map((o) =>
    o.userIntegrationId === userIntegrationId && o.userId === userId
      ? { ...o, revokedAt: new Date().toISOString() }
      : o
  );
  writeLocalStore(store);
  return true;
}

export async function saveApiCredentials(input: {
  userId: string;
  userIntegrationId: string;
  credentials: Record<string, string>;
}): Promise<Array<{ keyName: string; maskedPreview: string }>> {
  const previews: Array<{ keyName: string; maskedPreview: string }> = [];
  const pool = getPgPool();
  const now = new Date().toISOString();

  for (const [keyName, rawValue] of Object.entries(input.credentials)) {
    const trimmed = rawValue.trim();
    if (!trimmed) continue;
    const enc = encryptSecret(trimmed);
    const maskedPreview = maskSecret(trimmed);
    previews.push({ keyName, maskedPreview });

    if (pool) {
      await pool.query(
        `INSERT INTO api_credentials (user_id, user_integration_id, key_name, encrypted_value, iv, auth_tag, masked_preview)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (user_integration_id, key_name)
         DO UPDATE SET encrypted_value = EXCLUDED.encrypted_value,
                       iv = EXCLUDED.iv,
                       auth_tag = EXCLUDED.auth_tag,
                       masked_preview = EXCLUDED.masked_preview,
                       updated_at = NOW()`,
        [input.userId, input.userIntegrationId, keyName, enc.encryptedValue, enc.iv, enc.authTag, maskedPreview]
      );
    } else {
      const store = readLocalStore();
      const idx = store.apiCredentials.findIndex(
        (c) => c.userIntegrationId === input.userIntegrationId && c.keyName === keyName
      );
      const record: DbApiCredential = {
        id: idx >= 0 ? store.apiCredentials[idx].id : crypto.randomUUID(),
        userId: input.userId,
        userIntegrationId: input.userIntegrationId,
        keyName,
        encryptedValue: enc.encryptedValue,
        iv: enc.iv,
        authTag: enc.authTag,
        maskedPreview,
        createdAt: idx >= 0 ? store.apiCredentials[idx].createdAt : now,
        updatedAt: now,
      };
      if (idx >= 0) store.apiCredentials[idx] = record;
      else store.apiCredentials.push(record);
      writeLocalStore(store);
    }
  }
  return previews;
}

export async function listCredentialPreviews(
  userId: string,
  userIntegrationId: string
): Promise<Array<{ keyName: string; maskedPreview: string; updatedAt: string }>> {
  const pool = getPgPool();
  if (pool) {
    const res = await pool.query(
      `SELECT key_name as "keyName", masked_preview as "maskedPreview", updated_at as "updatedAt"
       FROM api_credentials WHERE user_id = $1 AND user_integration_id = $2`,
      [userId, userIntegrationId]
    );
    return res.rows;
  }
  const store = readLocalStore();
  return store.apiCredentials
    .filter((c) => c.userId === userId && c.userIntegrationId === userIntegrationId)
    .map((c) => ({ keyName: c.keyName, maskedPreview: c.maskedPreview, updatedAt: c.updatedAt }));
}

export async function getDecryptedApiCredentials(
  userId: string,
  userIntegrationId: string
): Promise<Record<string, string>> {
  const pool = getPgPool();
  let rows: DbApiCredential[] = [];
  if (pool) {
    const res = await pool.query(
      `SELECT id, user_id as "userId", user_integration_id as "userIntegrationId",
              key_name as "keyName", encrypted_value as "encryptedValue", iv, auth_tag as "authTag",
              masked_preview as "maskedPreview", created_at as "createdAt", updated_at as "updatedAt"
       FROM api_credentials WHERE user_id = $1 AND user_integration_id = $2`,
      [userId, userIntegrationId]
    );
    rows = res.rows;
  } else {
    const store = readLocalStore();
    rows = store.apiCredentials.filter(
      (c) => c.userId === userId && c.userIntegrationId === userIntegrationId
    );
  }
  const out: Record<string, string> = {};
  for (const row of rows) {
    out[row.keyName] = decryptSecret({
      encryptedValue: row.encryptedValue,
      iv: row.iv,
      authTag: row.authTag,
    });
  }
  return out;
}

export async function saveOAuthConnection(input: {
  userId: string;
  userIntegrationId: string;
  provider: string;
  providerAccountEmail: string | null;
  accessToken: string;
  refreshToken: string | null;
  scopes: string[];
  expiresAt: string | null;
}): Promise<DbOAuthConnection> {
  const now = new Date().toISOString();
  const encAccess = encryptSecret(input.accessToken);
  const encRefresh = input.refreshToken ? encryptSecret(input.refreshToken) : null;

  const pool = getPgPool();
  if (pool) {
    const res = await pool.query(
      `INSERT INTO oauth_connections (user_id, user_integration_id, provider, provider_account_email, encrypted_access_token, encrypted_refresh_token, token_iv, token_tag, scopes, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, user_id as "userId", user_integration_id as "userIntegrationId", provider,
                 provider_account_email as "providerAccountEmail", encrypted_access_token as "encryptedAccessToken",
                 encrypted_refresh_token as "encryptedRefreshToken", token_iv as "tokenIv", token_tag as "tokenTag",
                 scopes, expires_at as "expiresAt", revoked_at as "revokedAt", created_at as "createdAt", updated_at as "updatedAt"`,
      [
        input.userId,
        input.userIntegrationId,
        input.provider,
        input.providerAccountEmail,
        encAccess.encryptedValue,
        encRefresh ? JSON.stringify(encRefresh) : null,
        encAccess.iv,
        encAccess.authTag,
        input.scopes,
        input.expiresAt,
      ]
    );
    return res.rows[0];
  }

  const store = readLocalStore();
  const conn: DbOAuthConnection = {
    id: crypto.randomUUID(),
    userId: input.userId,
    userIntegrationId: input.userIntegrationId,
    provider: input.provider,
    providerAccountEmail: input.providerAccountEmail,
    encryptedAccessToken: encAccess.encryptedValue,
    encryptedRefreshToken: encRefresh?.encryptedValue ?? null,
    tokenIv: encAccess.iv,
    tokenTag: encAccess.authTag,
    refreshIv: encRefresh?.iv ?? null,
    refreshTag: encRefresh?.authTag ?? null,
    scopes: input.scopes,
    expiresAt: input.expiresAt,
    revokedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  store.oauthConnections.push(conn);
  writeLocalStore(store);
  return conn;
}

export async function getActiveOAuthTokens(
  userId: string,
  provider: string
): Promise<{ accessToken: string; refreshToken: string | null; email: string | null; expiresAt: string | null } | null> {
  const store = readLocalStore();
  const conn = store.oauthConnections
    .filter((o) => o.userId === userId && o.provider === provider && !o.revokedAt)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  if (!conn) return null;

  const accessToken = decryptSecret({
    encryptedValue: conn.encryptedAccessToken,
    iv: conn.tokenIv,
    authTag: conn.tokenTag,
  });
  let refreshToken: string | null = null;
  if (conn.encryptedRefreshToken && conn.refreshIv && conn.refreshTag) {
    refreshToken = decryptSecret({
      encryptedValue: conn.encryptedRefreshToken,
      iv: conn.refreshIv,
      authTag: conn.refreshTag,
    });
  }
  return {
    accessToken,
    refreshToken,
    email: conn.providerAccountEmail,
    expiresAt: conn.expiresAt,
  };
}

export async function saveGeneratedPrompt(input: {
  userId: string | null;
  integrationId: string;
  framework: string;
  language: string;
  databaseTech: string;
  deploymentEnv: string;
  integrationMethod: string;
  generatedPrompt: string;
  validationPassed: boolean;
}): Promise<DbIntegrationPrompt> {
  const now = new Date().toISOString();
  const pool = getPgPool();
  if (pool) {
    const res = await pool.query(
      `INSERT INTO integration_prompts (user_id, integration_id, framework, language, database_tech, deployment_env, integration_method, generated_prompt, validation_passed)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, user_id as "userId", integration_id as "integrationId", framework, language,
                 database_tech as "databaseTech", deployment_env as "deploymentEnv",
                 integration_method as "integrationMethod", generated_prompt as "generatedPrompt",
                 validation_passed as "validationPassed", created_at as "createdAt"`,
      [
        input.userId,
        input.integrationId,
        input.framework,
        input.language,
        input.databaseTech,
        input.deploymentEnv,
        input.integrationMethod,
        input.generatedPrompt,
        input.validationPassed,
      ]
    );
    return res.rows[0];
  }
  const store = readLocalStore();
  const record: DbIntegrationPrompt = {
    id: crypto.randomUUID(),
    ...input,
    createdAt: now,
  };
  store.integrationPrompts.unshift(record);
  store.integrationPrompts = store.integrationPrompts.slice(0, 100);
  writeLocalStore(store);
  return record;
}

export async function recordIntegrationLog(input: {
  userId: string;
  userIntegrationId?: string | null;
  integrationId: string;
  action: string;
  status: 'success' | 'error' | 'pending_approval';
  requestId: string;
  durationMs?: number | null;
  errorMessage?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const pool = getPgPool();
  if (pool) {
    await pool.query(
      `INSERT INTO integration_logs (user_id, user_integration_id, integration_id, action, status, request_id, duration_ms, error_message, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        input.userId,
        input.userIntegrationId ?? null,
        input.integrationId,
        input.action,
        input.status,
        input.requestId,
        input.durationMs ?? null,
        input.errorMessage ?? null,
        JSON.stringify(input.metadata ?? {}),
      ]
    );
    await pool.query(
      `INSERT INTO integration_usage (user_id, integration_id, period_date, request_count, success_count, error_count)
       VALUES ($1, $2, $3, 1, $4, $5)
       ON CONFLICT (user_id, integration_id, period_date)
       DO UPDATE SET request_count = integration_usage.request_count + 1,
                     success_count = integration_usage.success_count + $4,
                     error_count = integration_usage.error_count + $5`,
      [
        input.userId,
        input.integrationId,
        today,
        input.status === 'success' ? 1 : 0,
        input.status === 'error' ? 1 : 0,
      ]
    );
    return;
  }

  const store = readLocalStore();
  store.integrationLogs.unshift({
    id: crypto.randomUUID(),
    userId: input.userId,
    userIntegrationId: input.userIntegrationId ?? null,
    integrationId: input.integrationId,
    action: input.action,
    status: input.status,
    requestId: input.requestId,
    durationMs: input.durationMs ?? null,
    errorMessage: input.errorMessage ?? null,
    metadata: input.metadata ?? {},
    createdAt: now,
  });
  store.integrationLogs = store.integrationLogs.slice(0, 250);

  const usage = store.integrationUsage.find(
    (u) => u.userId === input.userId && u.integrationId === input.integrationId && u.periodDate === today
  );
  if (usage) {
    usage.requestCount += 1;
    if (input.status === 'success') usage.successCount += 1;
    if (input.status === 'error') usage.errorCount += 1;
  } else {
    store.integrationUsage.push({
      id: crypto.randomUUID(),
      userId: input.userId,
      integrationId: input.integrationId,
      periodDate: today,
      requestCount: 1,
      successCount: input.status === 'success' ? 1 : 0,
      errorCount: input.status === 'error' ? 1 : 0,
    });
  }
  writeLocalStore(store);
}

export async function listIntegrationLogs(userId: string, limit = 50): Promise<DbIntegrationLog[]> {
  const pool = getPgPool();
  if (pool) {
    const res = await pool.query(
      `SELECT id, user_id as "userId", user_integration_id as "userIntegrationId",
              integration_id as "integrationId", action, status, request_id as "requestId",
              duration_ms as "durationMs", error_message as "errorMessage", metadata, created_at as "createdAt"
       FROM integration_logs WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [userId, limit]
    );
    return res.rows;
  }
  const store = readLocalStore();
  return store.integrationLogs.filter((l) => l.userId === userId).slice(0, limit);
}

export async function listIntegrationUsage(userId: string): Promise<DbIntegrationUsage[]> {
  const pool = getPgPool();
  if (pool) {
    const res = await pool.query(
      `SELECT id, user_id as "userId", integration_id as "integrationId", period_date as "periodDate",
              request_count as "requestCount", success_count as "successCount", error_count as "errorCount"
       FROM integration_usage WHERE user_id = $1 ORDER BY period_date DESC`,
      [userId]
    );
    return res.rows;
  }
  const store = readLocalStore();
  return store.integrationUsage.filter((u) => u.userId === userId);
}

export async function recordWebhookEvent(input: {
  userId?: string | null;
  integrationId: string;
  eventId: string;
  eventType: string;
  signatureVerified: boolean;
  payload: Record<string, unknown>;
}): Promise<DbWebhookEvent> {
  const now = new Date().toISOString();
  const pool = getPgPool();
  if (pool) {
    const res = await pool.query(
      `INSERT INTO webhooks (user_id, integration_id, event_id, event_type, signature_verified, payload, processed_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (integration_id, event_id) DO UPDATE SET signature_verified = EXCLUDED.signature_verified
       RETURNING id, user_id as "userId", integration_id as "integrationId", event_id as "eventId",
                 event_type as "eventType", signature_verified as "signatureVerified", payload,
                 processed_at as "processedAt", created_at as "createdAt"`,
      [
        input.userId ?? null,
        input.integrationId,
        input.eventId,
        input.eventType,
        input.signatureVerified,
        JSON.stringify(input.payload),
      ]
    );
    return res.rows[0];
  }
  const store = readLocalStore();
  const ev: DbWebhookEvent = {
    id: crypto.randomUUID(),
    userId: input.userId ?? null,
    integrationId: input.integrationId,
    eventId: input.eventId,
    eventType: input.eventType,
    signatureVerified: input.signatureVerified,
    payload: input.payload,
    processedAt: now,
    createdAt: now,
  };
  store.webhooks.unshift(ev);
  store.webhooks = store.webhooks.slice(0, 100);
  writeLocalStore(store);
  return ev;
}

export async function recordAuditLog(input: {
  userId: string | null;
  actorEmail?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  const now = new Date().toISOString();
  const pool = getPgPool();
  if (pool) {
    await pool.query(
      `INSERT INTO audit_logs (user_id, actor_email, action, resource_type, resource_id, ip_address, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        input.userId,
        input.actorEmail ?? null,
        input.action,
        input.resourceType,
        input.resourceId ?? null,
        input.ipAddress ?? null,
        JSON.stringify(input.details ?? {}),
      ]
    );
    return;
  }
  const store = readLocalStore();
  store.auditLogs.unshift({
    id: crypto.randomUUID(),
    userId: input.userId,
    actorEmail: input.actorEmail ?? null,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId ?? null,
    ipAddress: input.ipAddress ?? null,
    details: input.details ?? {},
    createdAt: now,
  });
  store.auditLogs = store.auditLogs.slice(0, 250);
  writeLocalStore(store);
}

export async function listAuditLogs(userId: string, limit = 50): Promise<DbAuditLog[]> {
  const pool = getPgPool();
  if (pool) {
    const res = await pool.query(
      `SELECT id, user_id as "userId", actor_email as "actorEmail", action, resource_type as "resourceType",
              resource_id as "resourceId", ip_address as "ipAddress", details, created_at as "createdAt"
       FROM audit_logs WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [userId, limit]
    );
    return res.rows;
  }
  const store = readLocalStore();
  return store.auditLogs.filter((a) => a.userId === userId).slice(0, limit);
}
