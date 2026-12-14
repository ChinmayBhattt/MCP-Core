import type {
  AuthMethod,
  IntegrationCategoryId,
  IntegrationType,
  VerificationStatus,
} from '@/lib/db/types';

export interface CredentialField {
  keyName: string;
  label: string;
  placeholder: string;
  required: boolean;
  secret: boolean;
  description: string;
  envVar: string;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  requiresApproval: boolean;
  inputSchemaSummary: Record<string, string>;
}

export interface McpServerConfigSpec {
  available: boolean;
  isOfficialProviderServer: boolean;
  serverName: string;
  description: string;
  transport: 'streamable-http' | 'stdio' | 'both';
  endpointPath: string;
  stdioCommand: string;
  supportedClients: string[];
  requiredPermissions: string[];
  tools: McpToolDefinition[];
  clientConfigExamples: {
    claudeDesktop: string;
    antigravity: string;
    cursor: string;
  };
}

export interface SdkInfoSpec {
  packageName: string;
  installCommand: string;
  pythonPackage?: string;
  pythonInstallCommand?: string;
  baseUrl?: string;
  exampleRequest: string;
  exampleResponse: string;
}

export interface ManualGuideSpec {
  overview: string;
  prerequisites: string[];
  accountSetup: string[];
  installCommands: {
    node: string;
    python?: string;
  };
  configurationSteps: string[];
  envVariables: Array<{ name: string; description: string; example: string }>;
  backendCodeExample: string;
  mcpConfigurationNotes: string;
  authenticationSetup: string;
  testingProcedures: string[];
  commonErrors: Array<{ error: string; cause: string; solution: string }>;
}

export interface AiPromptTemplateConfig {
  architectureNotes: string;
  backendRequirements: string[];
  securityRequirements: string[];
  verificationChecklist: string[];
  pitfallsToAvoid: string[];
}

export interface IntegrationDefinition {
  id: string;
  providerName: string;
  tagline: string;
  category: IntegrationCategoryId;
  categoryLabel: string;
  description: string;
  integrationType: IntegrationType;
  supportedCapabilities: string[];
  authMethod: AuthMethod;
  requiredCredentials: CredentialField[];
  supportedMcpClients: string[];
  mcpServerConfig: McpServerConfigSpec;
  sdkInfo: SdkInfoSpec;
  manualGuide: ManualGuideSpec;
  aiPromptConfig: AiPromptTemplateConfig;
  documentationLinks: Array<{ label: string; url: string }>;
  versionInfo: {
    integrationVersion: string;
    sdkVersion: string;
    lastVerified: string;
  };
  verificationStatus: VerificationStatus;
  sensitiveActions: string[];
}
