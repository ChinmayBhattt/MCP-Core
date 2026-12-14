export type IntegrationCategoryId = 'ai-platforms' | 'payments' | 'email';

export type IntegrationType = 'ai_model' | 'ai_platform' | 'payments' | 'email';

export type AuthMethod = 'api_key' | 'oauth2' | 'api_key_secret' | 'mcp_config';

export type VerificationStatus = 'verified' | 'beta' | 'community';

export type UserIntegrationStatus = 'connected' | 'configured' | 'error' | 'disconnected';

export type EnvironmentType = 'development' | 'staging' | 'production';

export interface DbUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: 'developer' | 'admin';
  createdAt: string;
  updatedAt: string;
}

export interface DbUserIntegration {
  id: string;
  userId: string;
  integrationId: string;
  appName: string;
  environment: EnvironmentType;
  status: UserIntegrationStatus;
  lastTestedAt: string | null;
  lastError: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface DbApiCredential {
  id: string;
  userId: string;
  userIntegrationId: string;
  keyName: string;
  encryptedValue: string;
  iv: string;
  authTag: string;
  maskedPreview: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbOAuthConnection {
  id: string;
  userId: string;
  userIntegrationId: string;
  provider: string;
  providerAccountEmail: string | null;
  encryptedAccessToken: string;
  encryptedRefreshToken: string | null;
  tokenIv: string;
  tokenTag: string;
  refreshIv: string | null;
  refreshTag: string | null;
  scopes: string[];
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DbIntegrationPrompt {
  id: string;
  userId: string | null;
  integrationId: string;
  framework: string;
  language: string;
  databaseTech: string;
  deploymentEnv: string;
  integrationMethod: string;
  generatedPrompt: string;
  validationPassed: boolean;
  createdAt: string;
}

export interface DbIntegrationLog {
  id: string;
  userId: string;
  userIntegrationId: string | null;
  integrationId: string;
  action: string;
  status: 'success' | 'error' | 'pending_approval';
  requestId: string;
  durationMs: number | null;
  errorMessage: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface DbIntegrationUsage {
  id: string;
  userId: string;
  integrationId: string;
  periodDate: string;
  requestCount: number;
  successCount: number;
  errorCount: number;
}

export interface DbWebhookEvent {
  id: string;
  userId: string | null;
  integrationId: string;
  eventId: string;
  eventType: string;
  signatureVerified: boolean;
  payload: Record<string, unknown>;
  processedAt: string | null;
  createdAt: string;
}

export interface DbAuditLog {
  id: string;
  userId: string | null;
  actorEmail: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  ipAddress: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}
