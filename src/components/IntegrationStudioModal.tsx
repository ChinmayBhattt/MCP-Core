'use client';

import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Play,
  Server,
  ShieldAlert,
  Sparkles,
  Terminal,
  BookOpen,
  X,
} from 'lucide-react';
import type { IntegrationDefinition } from '@/lib/integrations/types';
import type { AuthUser } from './Navbar';

interface IntegrationStudioModalProps {
  integration: IntegrationDefinition | null;
  user: AuthUser | null;
  onClose: () => void;
  onOpenAuth: () => void;
  onSavedIntegration: () => void;
}

type StudioTab = 'prompt' | 'mcp' | 'sdk' | 'manual';

export function IntegrationStudioModal({
  integration,
  user,
  onClose,
  onOpenAuth,
  onSavedIntegration,
}: IntegrationStudioModalProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>('prompt');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Prompt Generator state
  const [framework, setFramework] = useState('Next.js');
  const [language, setLanguage] = useState('TypeScript');
  const [databaseTech, setDatabaseTech] = useState('PostgreSQL');
  const [deploymentEnv, setDeploymentEnv] = useState('Vercel');
  const [integrationMethod, setIntegrationMethod] = useState('Full-Stack (SDK + MCP)');
  const [appContext, setAppContext] = useState('');
  const [generatedPrompt, setGeneratedPrompt] = useState('');
  const [promptChecks, setPromptChecks] = useState<Array<{ name: string; passed: boolean }>>([]);
  const [promptLoading, setPromptLoading] = useState(false);

  // MCP Client Config tab
  const [mcpClientTab, setMcpClientTab] = useState<'antigravity' | 'claudeDesktop' | 'cursor'>(
    'antigravity'
  );
  const [mcpHealthResult, setMcpHealthResult] = useState<string | null>(null);

  // Credentials & Live Test state
  const [appName, setAppName] = useState('default-app');
  const [environment, setEnvironment] = useState<'development' | 'staging' | 'production'>(
    'development'
  );
  const [credValues, setCredValues] = useState<Record<string, string>>({});
  const [saveLoading, setSaveLoading] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!integration) return;
    let cancelled = false;
    async function runGenerate() {
      if (!integration) return;
      setPromptLoading(true);
      try {
        const res = await fetch('/api/prompts/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            integrationId: integration.id,
            framework,
            language,
            databaseTech,
            deploymentEnv,
            integrationMethod,
            appContext: appContext.trim() || undefined,
          }),
        });
        const data = await res.json();
        if (!cancelled && res.ok) {
          setGeneratedPrompt(data.prompt);
          setPromptChecks(data.validation?.checks ?? []);
        }
      } finally {
        if (!cancelled) setPromptLoading(false);
      }
    }
    runGenerate();
    return () => {
      cancelled = true;
    };
  }, [
    integration,
    framework,
    language,
    databaseTech,
    deploymentEnv,
    integrationMethod,
    appContext,
  ]);

  if (!integration) return null;

  async function copyText(key: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  async function pingMcpHealth() {
    setMcpHealthResult('Checking...');
    try {
      const res = await fetch('/api/mcp/health');
      const data = await res.json();
      const match = data.servers?.find((s: { id: string }) => s.id === integration?.id);
      setMcpHealthResult(
        match
          ? `Healthy — ${match.serverName} (${match.toolsCount} tools ready at ${match.endpointPath})`
          : 'Healthy — MCP server registry reachable'
      );
    } catch {
      setMcpHealthResult('Failed to reach /api/mcp/health');
    }
  }

  async function handleSaveAndTest(e: React.FormEvent) {
    e.preventDefault();
    if (!integration) return;
    if (!user) {
      onOpenAuth();
      return;
    }
    setSaveLoading(true);
    setTestResult(null);
    try {
      const saveRes = await fetch('/api/user-integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          integrationId: integration.id,
          appName,
          environment,
          credentials: credValues,
        }),
      });
      const saveData = await saveRes.json();
      if (!saveRes.ok) {
        setTestResult({ ok: false, message: saveData.error || 'Failed to save configuration' });
        return;
      }

      const testRes = await fetch(`/api/user-integrations/${saveData.userIntegration.id}/test`, {
        method: 'POST',
      });
      const testData = await testRes.json();
      onSavedIntegration();
      setTestResult({
        ok: testRes.ok,
        message: testRes.ok
          ? testData.detail || 'Connection verified!'
          : testData.error || 'Saved, but live verification failed.',
      });
    } catch {
      setTestResult({ ok: false, message: 'Network error while saving/testing integration' });
    } finally {
      setSaveLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#08080c] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 bg-[#0b0b11] px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-semibold text-white">{integration.providerName}</h2>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                {integration.verificationStatus}
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-[11px] text-zinc-400">
                v{integration.versionInfo.integrationVersion}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-400">{integration.tagline}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 4-Method Tabs */}
        <div className="flex flex-wrap gap-1 border-b border-white/10 bg-[#09090e] px-6 py-2.5">
          {[
            { id: 'prompt' as const, label: '1. Copy AI Prompt', icon: Sparkles },
            { id: 'mcp' as const, label: '2. Connect MCP Server', icon: Server },
            { id: 'sdk' as const, label: '3. SDK / API & Test', icon: KeyRound },
            { id: 'manual' as const, label: '4. Manual Guide', icon: BookOpen },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#22d3ee] text-[#040407]'
                    : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'prompt' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    Framework
                  </label>
                  <select
                    value={framework}
                    onChange={(e) => setFramework(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-2.5 py-2 text-xs text-white focus:border-[#22d3ee]/50 focus:outline-none"
                  >
                    {['Next.js', 'React', 'Node.js', 'FastAPI', 'Express.js'].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    Language
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-2.5 py-2 text-xs text-white focus:border-[#22d3ee]/50 focus:outline-none"
                  >
                    {['TypeScript', 'JavaScript', 'Python'].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    Database
                  </label>
                  <select
                    value={databaseTech}
                    onChange={(e) => setDatabaseTech(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-2.5 py-2 text-xs text-white focus:border-[#22d3ee]/50 focus:outline-none"
                  >
                    {['PostgreSQL', 'Supabase', 'Prisma', 'Drizzle', 'None'].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    Deployment
                  </label>
                  <select
                    value={deploymentEnv}
                    onChange={(e) => setDeploymentEnv(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-2.5 py-2 text-xs text-white focus:border-[#22d3ee]/50 focus:outline-none"
                  >
                    {['Vercel', 'Docker', 'Node Server', 'AWS / Cloud'].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    Method
                  </label>
                  <select
                    value={integrationMethod}
                    onChange={(e) => setIntegrationMethod(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-2.5 py-2 text-xs text-white focus:border-[#22d3ee]/50 focus:outline-none"
                  >
                    {['Full-Stack (SDK + MCP)', 'SDK / API', 'MCP Server'].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                  Target App Context (optional — helps tailor the agent prompt)
                </label>
                <input
                  type="text"
                  value={appContext}
                  onChange={(e) => setAppContext(e.target.value)}
                  placeholder="e.g., SaaS billing portal with Next.js App Router and Supabase Auth"
                  className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-[#22d3ee]/50 focus:outline-none"
                />
              </div>

              {/* Validation Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0b11] px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  {promptChecks.map((check) => (
                    <span
                      key={check.name}
                      className={`inline-flex items-center gap-1 text-[11px] ${
                        check.passed ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {check.name}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => copyText('prompt', generatedPrompt)}
                  disabled={!generatedPrompt || promptLoading}
                  className="flex items-center gap-1.5 rounded-xl bg-[#22d3ee] px-3.5 py-1.5 text-xs font-semibold text-[#040407] hover:bg-[#67e8f9] transition-colors cursor-pointer"
                >
                  {copiedKey === 'prompt' ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied Prompt
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy AI Prompt
                    </>
                  )}
                </button>
              </div>

              <pre className="max-h-[380px] overflow-auto rounded-xl border border-white/10 bg-[#040407] p-4 font-mono text-xs leading-relaxed text-zinc-300 whitespace-pre-wrap">
                {promptLoading ? 'Generating tailored integration prompt...' : generatedPrompt}
              </pre>
            </div>
          )}

          {activeTab === 'mcp' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-white/10 bg-[#0b0b11] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-white">
                        {integration.mcpServerConfig.serverName}
                      </span>
                      <span className="rounded-full border border-[#22d3ee]/30 bg-[#22d3ee]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#22d3ee]">
                        {integration.mcpServerConfig.isOfficialProviderServer
                          ? 'Official Provider MCP'
                          : 'MCP-Core Adapter'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">
                      {integration.mcpServerConfig.description}
                    </p>
                  </div>
                  <button
                    onClick={pingMcpHealth}
                    className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 text-[#22d3ee]" />
                    Test MCP Health
                  </button>
                </div>

                {mcpHealthResult && (
                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 font-mono text-xs text-emerald-300">
                    {mcpHealthResult}
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-3 pt-1">
                  <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                    <div className="text-[11px] font-medium text-zinc-400 mb-1">
                      Streamable HTTP Endpoint
                    </div>
                    <div className="flex items-center justify-between gap-2 font-mono text-xs text-[#22d3ee]">
                      <span className="truncate">{integration.mcpServerConfig.endpointPath}</span>
                      <button
                        onClick={() =>
                          copyText(
                            'endpoint',
                            `http://localhost:3000${integration.mcpServerConfig.endpointPath}`
                          )
                        }
                        className="text-zinc-400 hover:text-white cursor-pointer"
                      >
                        {copiedKey === 'endpoint' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                    <div className="text-[11px] font-medium text-zinc-400 mb-1">
                      Local stdio Command
                    </div>
                    <div className="flex items-center justify-between gap-2 font-mono text-xs text-zinc-200">
                      <span className="truncate">{integration.mcpServerConfig.stdioCommand}</span>
                      <button
                        onClick={() => copyText('stdio', integration.mcpServerConfig.stdioCommand)}
                        className="text-zinc-400 hover:text-white cursor-pointer"
                      >
                        {copiedKey === 'stdio' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tools List */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2.5">
                  Exposed MCP Tools ({integration.mcpServerConfig.tools.length})
                </h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  {integration.mcpServerConfig.tools.map((tool) => (
                    <div
                      key={tool.name}
                      className="rounded-xl border border-white/10 bg-[#0b0b11] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-white">
                          {tool.name}
                        </span>
                        {tool.requiresApproval && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">
                            <ShieldAlert className="h-3 w-3" />
                            Approval Gate
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">{tool.description}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Client Configs */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex gap-1.5">
                    {(
                      [
                        { id: 'antigravity', label: 'Google Antigravity' },
                        { id: 'claudeDesktop', label: 'Claude Desktop' },
                        { id: 'cursor', label: 'Cursor' },
                      ] as const
                    ).map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setMcpClientTab(c.id)}
                        className={`rounded-lg px-3 py-1 text-xs font-medium cursor-pointer ${
                          mcpClientTab === c.id
                            ? 'bg-white/15 text-white'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() =>
                      copyText(
                        'mcp-cfg',
                        integration.mcpServerConfig.clientConfigExamples[mcpClientTab]
                      )
                    }
                    className="flex items-center gap-1 text-xs text-[#22d3ee] hover:underline cursor-pointer"
                  >
                    {copiedKey === 'mcp-cfg' ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy Config
                      </>
                    )}
                  </button>
                </div>
                <pre className="rounded-xl border border-white/10 bg-[#040407] p-4 font-mono text-xs text-zinc-300 overflow-x-auto">
                  {integration.mcpServerConfig.clientConfigExamples[mcpClientTab]}
                </pre>
              </div>
            </div>
          )}

          {activeTab === 'sdk' && (
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Left: SDK Reference */}
              <div className="space-y-4">
                <div className="rounded-xl border border-white/10 bg-[#0b0b11] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">
                      SDK Installation ({integration.sdkInfo.packageName})
                    </span>
                    <button
                      onClick={() => copyText('install', integration.sdkInfo.installCommand)}
                      className="flex items-center gap-1 text-xs text-[#22d3ee] cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                      {copiedKey === 'install' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs text-zinc-200">
                    <Terminal className="h-3.5 w-3.5 text-[#22d3ee]" />
                    <span>{integration.sdkInfo.installCommand}</span>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-zinc-300 mb-1.5">Example Request</h4>
                  <pre className="rounded-xl border border-white/10 bg-[#040407] p-3.5 font-mono text-[11px] text-zinc-300 overflow-x-auto">
                    {integration.sdkInfo.exampleRequest}
                  </pre>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-zinc-300 mb-1.5">Example Response</h4>
                  <pre className="rounded-xl border border-white/10 bg-[#040407] p-3.5 font-mono text-[11px] text-zinc-400 overflow-x-auto">
                    {integration.sdkInfo.exampleResponse}
                  </pre>
                </div>
              </div>

              {/* Right: Live Connect & Test */}
              <div className="rounded-xl border border-white/10 bg-[#0b0b11] p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Configure & Verify Live Connection
                  </h3>
                  <p className="mt-1 text-xs text-zinc-400">
                    Credentials are encrypted with AES-256-GCM at rest and never exposed to client
                    code.
                  </p>
                </div>

                {integration.authMethod === 'oauth2' ? (
                  <div className="space-y-3 pt-2">
                    <p className="text-xs text-zinc-300">
                      {integration.providerName} uses OAuth 2.0 Authorization Code flow with offline
                      refresh tokens.
                    </p>
                    {user ? (
                      <a
                        href={`/api/oauth/gmail/authorize?appName=${encodeURIComponent(appName)}`}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#22d3ee] px-4 py-2.5 text-xs font-semibold text-[#040407] hover:bg-[#67e8f9] transition-colors"
                      >
                        Connect Gmail OAuth 2.0
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <button
                        onClick={onOpenAuth}
                        className="rounded-xl bg-[#22d3ee] px-4 py-2.5 text-xs font-semibold text-[#040407] cursor-pointer"
                      >
                        Sign In to Connect OAuth
                      </button>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSaveAndTest} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">App Name</label>
                        <input
                          type="text"
                          value={appName}
                          onChange={(e) => setAppName(e.target.value)}
                          className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white focus:border-[#22d3ee]/50 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">Environment</label>
                        <select
                          value={environment}
                          onChange={(e) =>
                            setEnvironment(
                              e.target.value as 'development' | 'staging' | 'production'
                            )
                          }
                          className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white focus:border-[#22d3ee]/50 focus:outline-none"
                        >
                          <option value="development">development</option>
                          <option value="staging">staging</option>
                          <option value="production">production</option>
                        </select>
                      </div>
                    </div>

                    {integration.requiredCredentials.map((field) => (
                      <div key={field.keyName}>
                        <label className="block text-[11px] font-medium text-zinc-300 mb-1">
                          {field.label}{' '}
                          <span className="font-mono text-zinc-500">({field.envVar})</span>
                        </label>
                        <input
                          type={field.secret ? 'password' : 'text'}
                          required={field.required}
                          value={credValues[field.keyName] || ''}
                          onChange={(e) =>
                            setCredValues((prev) => ({
                              ...prev,
                              [field.keyName]: e.target.value,
                            }))
                          }
                          placeholder={field.placeholder}
                          className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-[#22d3ee]/50 focus:outline-none"
                        />
                        <p className="mt-1 text-[10px] text-zinc-500">{field.description}</p>
                      </div>
                    ))}

                    {testResult && (
                      <div
                        className={`rounded-xl border px-3 py-2 text-xs ${
                          testResult.ok
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        {testResult.message}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={saveLoading}
                      className="w-full rounded-xl bg-[#22d3ee] px-4 py-2.5 text-xs font-semibold text-[#040407] hover:bg-[#67e8f9] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {saveLoading
                        ? 'Encrypting & Testing...'
                        : user
                        ? 'Save Encrypted Credentials & Test Connection'
                        : 'Sign In to Save & Test'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          {activeTab === 'manual' && (
            <div className="space-y-5 text-xs text-zinc-300">
              <div className="rounded-xl border border-white/10 bg-[#0b0b11] p-4 space-y-2">
                <h3 className="text-sm font-semibold text-white">1. Overview</h3>
                <p className="text-zinc-400 leading-relaxed">{integration.manualGuide.overview}</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-white/10 bg-[#0b0b11] p-4 space-y-2">
                  <h4 className="font-semibold text-white">2. Prerequisites</h4>
                  <ul className="list-disc pl-4 space-y-1 text-zinc-400">
                    {integration.manualGuide.prerequisites.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0b0b11] p-4 space-y-2">
                  <h4 className="font-semibold text-white">3. Account & API Access</h4>
                  <ol className="list-decimal pl-4 space-y-1 text-zinc-400">
                    {integration.manualGuide.accountSetup.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#0b0b11] p-4 space-y-3">
                <h4 className="font-semibold text-white">4. Environment Variables</h4>
                <div className="space-y-2">
                  {integration.manualGuide.envVariables.map((env) => (
                    <div
                      key={env.name}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/40 px-3 py-2"
                    >
                      <div>
                        <span className="font-mono text-[#22d3ee]">{env.name}</span>
                        <span className="ml-2 text-zinc-400">— {env.description}</span>
                      </div>
                      <code className="font-mono text-[11px] text-zinc-500">{env.example}</code>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#0b0b11] p-4 space-y-2">
                <h4 className="font-semibold text-white">5. Backend Implementation Example</h4>
                <pre className="rounded-xl border border-white/10 bg-[#040407] p-3.5 font-mono text-[11px] text-zinc-300 overflow-x-auto">
                  {integration.manualGuide.backendCodeExample}
                </pre>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-white/10 bg-[#0b0b11] p-4 space-y-2">
                  <h4 className="font-semibold text-white">6. Testing Procedures</h4>
                  <ul className="list-disc pl-4 space-y-1 text-zinc-400">
                    {integration.manualGuide.testingProcedures.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0b0b11] p-4 space-y-2">
                  <h4 className="font-semibold text-white">7. Common Errors & Solutions</h4>
                  <div className="space-y-2">
                    {integration.manualGuide.commonErrors.map((err) => (
                      <div key={err.error} className="rounded-lg bg-black/40 p-2.5">
                        <div className="font-mono text-[11px] text-rose-300">{err.error}</div>
                        <div className="mt-0.5 text-zinc-400">{err.solution}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {integration.documentationLinks.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/10"
                  >
                    {link.label}
                    <ExternalLink className="h-3 w-3 text-[#22d3ee]" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
