import { getIntegrationById } from '@/lib/integrations/registry';
import type { IntegrationDefinition } from '@/lib/integrations/types';

export type TargetFramework = 'Next.js' | 'React' | 'Node.js' | 'FastAPI' | 'Express.js';
export type TargetLanguage = 'TypeScript' | 'JavaScript' | 'Python';
export type TargetDatabase = 'PostgreSQL' | 'Supabase' | 'Prisma' | 'Drizzle' | 'None';
export type TargetDeployment = 'Vercel' | 'Docker' | 'Node Server' | 'AWS / Cloud';
export type TargetMethod = 'SDK / API' | 'MCP Server' | 'Full-Stack (SDK + MCP)';

export interface PromptGenerationRequest {
  integrationId: string;
  framework: TargetFramework;
  language: TargetLanguage;
  databaseTech: TargetDatabase;
  deploymentEnv: TargetDeployment;
  integrationMethod: TargetMethod;
  appContext?: string;
}

export interface PromptValidationCheck {
  name: string;
  passed: boolean;
}

export interface PromptGenerationResult {
  prompt: string;
  validation: {
    valid: boolean;
    checks: PromptValidationCheck[];
  };
}

function getInstallCommand(integration: IntegrationDefinition, language: TargetLanguage): string {
  if (language === 'Python' && integration.sdkInfo.pythonInstallCommand) {
    return integration.sdkInfo.pythonInstallCommand;
  }
  return integration.sdkInfo.installCommand;
}

function getFrameworkGuidance(framework: TargetFramework, language: TargetLanguage): string {
  switch (framework) {
    case 'Next.js':
      return 'Place all provider SDK calls inside Next.js App Router Route Handlers (`src/app/api/.../route.ts`) or Server Actions. Never import server secrets into `"use client"` components.';
    case 'React':
      return 'React is a client-side UI library. Do NOT call provider APIs with secret keys from React components—create or reuse a backend API endpoint and call it from React via `fetch`.';
    case 'FastAPI':
      return 'Implement integration endpoints as FastAPI routers (`APIRouter`) with Pydantic request/response models and async dependency injection.';
    case 'Express.js':
      return 'Implement integration endpoints as Express Router modules with Zod/schema validation middleware and centralized error handling.';
    case 'Node.js':
    default:
      return language === 'Python'
        ? 'Implement a modular Python service module with environment-based configuration and explicit exception handling.'
        : 'Implement a modular Node.js service module with strict TypeScript/schema validation and structured error handling.';
  }
}

export function validateGeneratedPrompt(
  prompt: string,
  integration: IntegrationDefinition
): { valid: boolean; checks: PromptValidationCheck[] } {
  const checks: PromptValidationCheck[] = [
    {
      name: 'Includes repository inspection directive',
      passed: prompt.includes('Inspect the existing repository'),
    },
    {
      name: 'Specifies provider name & capabilities',
      passed: prompt.includes(integration.providerName),
    },
    {
      name: 'Includes exact environment variables',
      passed: integration.manualGuide.envVariables.every((v) => prompt.includes(v.name)),
    },
    {
      name: 'Includes security & credential rules',
      passed: prompt.includes('Ask the user for any missing credentials'),
    },
    {
      name: 'Includes testing & verification steps',
      passed: prompt.includes('Verification & Testing'),
    },
  ];

  return {
    valid: checks.every((c) => c.passed),
    checks,
  };
}

export function generateIntegrationPrompt(req: PromptGenerationRequest): PromptGenerationResult {
  const integration = getIntegrationById(req.integrationId);
  if (!integration) {
    throw new Error(`Unknown integration: ${req.integrationId}`);
  }

  const installCmd = getInstallCommand(integration, req.language);
  const frameworkGuide = getFrameworkGuidance(req.framework, req.language);
  const envLines = integration.manualGuide.envVariables
    .map((v) => `- \`${v.name}\`: ${v.description}`)
    .join('\n');

  const backendReqs = integration.aiPromptConfig.backendRequirements
    .map((r) => `- ${r}`)
    .join('\n');
  const securityReqs = integration.aiPromptConfig.securityRequirements
    .map((r) => `- ${r}`)
    .join('\n');
  const verificationSteps = integration.aiPromptConfig.verificationChecklist
    .map((v) => `- [ ] ${v}`)
    .join('\n');
  const pitfalls = integration.aiPromptConfig.pitfallsToAvoid
    .map((p) => `- ${p}`)
    .join('\n');
  const docs = integration.documentationLinks
    .map((d) => `- ${d.label}: ${d.url}`)
    .join('\n');

  const mcpSection =
    req.integrationMethod === 'MCP Server' || req.integrationMethod === 'Full-Stack (SDK + MCP)'
      ? `
## 4. MCP Server Configuration (${integration.mcpServerConfig.isOfficialProviderServer ? 'Official' : 'MCP-Core Adapter'})
- **Server Name**: \`${integration.mcpServerConfig.serverName}\`
- **Transport**: \`${integration.mcpServerConfig.transport}\`
- **Streamable HTTP Endpoint**: \`${integration.mcpServerConfig.endpointPath}\`
- **Stdio Command**: \`${integration.mcpServerConfig.stdioCommand}\`
- **Exposed Tools**: ${integration.mcpServerConfig.tools.map((t) => `\`${t.name}\``).join(', ')}
- Use the official \`@modelcontextprotocol/sdk\` with Zod argument validation.
`
      : '';

  const dbSection =
    req.databaseTech !== 'None'
      ? `- **Database Layer (${req.databaseTech})**: Persist integration state, encrypted credentials/tokens, and audit/usage logs using the existing ${req.databaseTech} setup without breaking existing migrations.`
      : '- **Persistence**: Store configuration in environment variables; do not introduce an unnecessary database dependency.';

  const prompt = `# Integration Task: Add ${integration.providerName} to ${req.framework} (${req.language})

## 0. Mandatory Repository Inspection Rules
Before creating or editing any file:
1. **Inspect the existing repository** structure, \`package.json\` / \`pyproject.toml\`, routing conventions, auth middleware, and database client.
2. **Understand the existing framework and architecture** and reuse existing utilities, UI components, and error handlers.
3. **Avoid unnecessary modifications** and **never overwrite existing functionality**.
4. **Ask the user for any missing credentials** rather than inventing, guessing, or hardcoding keys.
5. **Follow official provider documentation** listed below; never fabricate undocumented endpoints or SDK methods.

## 1. Target Application Context
- **Provider**: ${integration.providerName} (\`${integration.id}\`, v${integration.versionInfo.integrationVersion})
- **Integration Method**: ${req.integrationMethod}
- **Framework**: ${req.framework}
- **Language**: ${req.language}
- **Database**: ${req.databaseTech}
- **Deployment Target**: ${req.deploymentEnv}${req.appContext ? `\n- **Application Context**: ${req.appContext}` : ''}

## 2. Architecture & Dependencies
${integration.aiPromptConfig.architectureNotes}

- **Framework Rule**: ${frameworkGuide}
${dbSection}
- **Install Dependencies**:
\`\`\`bash
${installCmd}
\`\`\`
- **Required Environment Variables** (add to \`.env.local\` / deployment secrets, never commit):
${envLines}

## 3. Backend Implementation Requirements
${backendReqs}
${mcpSection}
## 5. Authentication & Security Requirements
- **Auth Method**: \`${integration.authMethod}\`
${securityReqs}
${integration.sensitiveActions.length > 0 ? `- **Explicit Approval Gate**: Require authenticated user confirmation before executing sensitive actions: ${integration.sensitiveActions.map((a) => `\`${a}\``).join(', ')}.` : ''}

## 6. Pitfalls to Avoid
${pitfalls}

## 7. Verification & Testing
After implementing the integration, run the project typecheck/lint/tests and verify:
${verificationSteps}
- Confirm the application builds cleanly for ${req.deploymentEnv}.

## 8. Official Documentation References
${docs}
`;

  const validation = validateGeneratedPrompt(prompt, integration);
  return { prompt, validation };
}
