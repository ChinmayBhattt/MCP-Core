'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Layers,
  Play,
  Server,
  ShieldAlert,
  Sparkles,
  Terminal,
} from 'lucide-react';
import type { IntegrationDefinition } from '@/lib/integrations/types';
import { AuthModal } from './AuthModal';
import { IntegrationStudioModal } from './IntegrationStudioModal';
import { Navbar, type AuthUser } from './Navbar';
import {
  WorkspaceSection,
  type AuditItem,
  type LogItem,
  type UserIntegrationItem,
} from './WorkspaceSection';

interface DashboardClientProps {
  integrations: IntegrationDefinition[];
}

interface UsageItem {
  requestCount: number;
  successCount: number;
  errorCount: number;
}

export function DashboardClient({ integrations }: DashboardClientProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [selectedIntegration, setSelectedIntegration] = useState<IntegrationDefinition | null>(
    null
  );
  const [mcpHealthy, setMcpHealthy] = useState<boolean | null>(null);
  const [storageMode, setStorageMode] = useState<string>('checking...');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [userIntegrations, setUserIntegrations] = useState<UserIntegrationItem[]>([]);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [usage, setUsage] = useState<UsageItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditItem[]>([]);

  // Live MCP JSON-RPC Inspector state
  const [probingId, setProbingId] = useState<string | null>(null);
  const [probeOutput, setProbeOutput] = useState<{
    providerId: string;
    ok: boolean;
    payload: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [meRes, healthRes, mcpRes] = await Promise.all([
        fetch('/api/auth/me'),
        fetch('/api/health'),
        fetch('/api/mcp/health'),
      ]);
      const meData = await meRes.json();
      setUser(meData.user ?? null);

      if (healthRes.ok) {
        const h = await healthRes.json();
        setStorageMode(h.storageMode || 'local-encrypted-store');
      }
      setMcpHealthy(mcpRes.ok);

      if (meData.user) {
        const [uiRes, logsRes] = await Promise.all([
          fetch('/api/user-integrations'),
          fetch('/api/logs'),
        ]);
        if (uiRes.ok) {
          const uiData = await uiRes.json();
          setUserIntegrations(uiData.userIntegrations ?? []);
        }
        if (logsRes.ok) {
          const logsData = await logsRes.json();
          setLogs(logsData.logs ?? []);
          setUsage(logsData.usage ?? []);
          setAuditLogs(logsData.auditLogs ?? []);
        }
      } else {
        setUserIntegrations([]);
        setLogs([]);
        setUsage([]);
        setAuditLogs([]);
      }
    } catch {
      setMcpHealthy(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      if (active) await loadData();
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadData]);

  async function handleLogout() {
    await fetch('/api/auth/me', { method: 'DELETE' });
    setUser(null);
    setUserIntegrations([]);
    setLogs([]);
    setUsage([]);
    setAuditLogs([]);
  }

  async function copyText(key: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  }

  async function probeMcpServer(providerId: string) {
    setProbingId(providerId);
    setProbeOutput(null);
    try {
      const res = await fetch(`/api/mcp/${providerId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/list',
          params: {},
        }),
      });
      const text = await res.text();
      let formatted = text;
      try {
        formatted = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        // keep raw text if SSE
      }
      setProbeOutput({ providerId, ok: res.ok, payload: formatted });
    } catch (err) {
      setProbeOutput({
        providerId,
        ok: false,
        payload: err instanceof Error ? err.message : 'Failed to reach MCP endpoint',
      });
    } finally {
      setProbingId(null);
    }
  }

  const totalTools = useMemo(
    () => integrations.reduce((acc, i) => acc + i.mcpServerConfig.tools.length, 0),
    [integrations]
  );

  const connectedCount = useMemo(
    () => userIntegrations.filter((u) => u.status === 'connected').length,
    [userIntegrations]
  );

  const usageTotals = useMemo(() => {
    const reqs = usage.reduce((a, u) => a + u.requestCount, 0);
    const ok = usage.reduce((a, u) => a + u.successCount, 0);
    return {
      reqs,
      rate: reqs > 0 ? Math.round((ok / reqs) * 100) : 100,
    };
  }, [usage]);

  const filteredServers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return integrations;
    return integrations.filter(
      (i) =>
        i.providerName.toLowerCase().includes(q) ||
        i.mcpServerConfig.serverName.toLowerCase().includes(q) ||
        i.mcpServerConfig.tools.some((t) => t.name.toLowerCase().includes(q))
    );
  }, [integrations, search]);

  return (
    <div className="min-h-screen bg-[#040407] text-[#f4f4f5]">
      <div className="hero-atmosphere border-b border-white/10 pb-10">
        <Navbar
          user={user}
          mcpHealthy={mcpHealthy}
          onOpenAuth={() => setAuthModalOpen(true)}
          onLogout={handleLogout}
        />

        <div className="mx-auto max-w-6xl px-4 pt-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs text-[#22d3ee]">
                MCP-Core Control Plane
              </span>
              <h1 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                Integration &amp; MCP Dashboard
              </h1>
              <p className="mt-2 max-w-2xl text-xs sm:text-sm text-zinc-400">
                Inspect live Streamable HTTP &amp; stdio MCP servers, probe JSON-RPC tools, manage
                encrypted provider credentials, and monitor execution logs in one place.
              </p>
            </div>
            {!user && (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="self-start rounded-xl bg-[#22d3ee] px-4 py-2.5 text-xs font-semibold text-[#040407] hover:bg-[#67e8f9] transition-colors cursor-pointer"
              >
                Sign In to Unlock Vault
              </button>
            )}
          </div>

          {/* Summary Bento */}
          <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-white/10 bg-[#0a0a0f]/90 p-4">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>MCP Servers</span>
                <Server className="h-4 w-4 text-[#22d3ee]" />
              </div>
              <div className="mt-2 text-2xl font-semibold text-white">{integrations.length}</div>
              <div className="mt-1 font-mono text-[11px] text-zinc-500">
                {totalTools} tools · HTTP + stdio
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0a0a0f]/90 p-4">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Connected Providers</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 text-2xl font-semibold text-white">
                {user ? connectedCount : '—'}
              </div>
              <div className="mt-1 font-mono text-[11px] text-zinc-500">
                {user ? `${userIntegrations.length} total configured` : 'Sign in to view'}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0a0a0f]/90 p-4">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>API &amp; Tool Calls</span>
                <Activity className="h-4 w-4 text-[#22d3ee]" />
              </div>
              <div className="mt-2 text-2xl font-semibold text-white">
                {user ? usageTotals.reqs : '—'}
              </div>
              <div className="mt-1 font-mono text-[11px] text-zinc-500">
                {user ? `${usageTotals.rate}% success rate` : 'Tenant-isolated metrics'}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0a0a0f]/90 p-4">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Vault &amp; Storage</span>
                <Database className="h-4 w-4 text-[#22d3ee]" />
              </div>
              <div className="mt-2 text-base font-semibold text-white truncate">AES-256-GCM</div>
              <div className="mt-1 font-mono text-[11px] text-zinc-500 truncate">{storageMode}</div>
            </div>
          </div>
        </div>
      </div>

      {/* How MCP-Core Works (Clarity Strip) */}
      <section className="mx-auto max-w-6xl px-4 py-10 border-b border-white/10">
        <div className="flex items-center gap-2 mb-4">
          <Layers className="h-4 w-4 text-[#22d3ee]" />
          <h2 className="text-sm font-semibold text-white">How MCP-Core Works</h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              step: '01',
              title: 'Select Provider & Method',
              desc: 'Choose AI Prompt, MCP Server, SDK/API, or Manual Guide for any supported integration.',
            },
            {
              step: '02',
              title: 'Encrypt Credentials',
              desc: 'Save API keys or Gmail OAuth 2.0 tokens encrypted with AES-256-GCM per app & environment.',
            },
            {
              step: '03',
              title: 'Connect MCP Client',
              desc: 'Paste the Streamable HTTP URL or stdio command into Antigravity, Claude Desktop, or Cursor.',
            },
            {
              step: '04',
              title: 'Test, Approve & Monitor',
              desc: 'Run live connection probes, enforce approval gates on payments/emails, and review audit logs.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-white/10 bg-[#0a0a0f] p-4 space-y-1.5"
            >
              <span className="font-mono text-[11px] text-[#22d3ee]">{item.step}</span>
              <h3 className="text-xs font-semibold text-white">{item.title}</h3>
              <p className="text-[11px] leading-relaxed text-zinc-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* MCP Server Manager */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <span className="font-mono text-xs text-[#22d3ee]">01 / MCP Server Control Plane</span>
            <h2 className="mt-1 text-xl font-semibold text-white">
              Registered MCP Servers &amp; Adapters
            </h2>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by server or tool name..."
            className="w-full sm:w-64 rounded-xl border border-white/10 bg-[#0a0a0f] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#22d3ee]/50 focus:outline-none"
          />
        </div>

        {probeOutput && (
          <div className="mb-6 rounded-2xl border border-white/10 bg-[#08080c] p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-xs text-white">
                MCP JSON-RPC `tools/list` Response —{' '}
                <span className={probeOutput.ok ? 'text-emerald-400' : 'text-rose-400'}>
                  {probeOutput.providerId} ({probeOutput.ok ? '200 OK' : 'Error'})
                </span>
              </span>
              <button
                onClick={() => setProbeOutput(null)}
                className="text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <pre className="max-h-64 overflow-auto rounded-xl border border-white/10 bg-[#040407] p-3 font-mono text-[11px] text-zinc-300">
              {probeOutput.payload}
            </pre>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-4">
          {filteredServers.map((item) => {
            const uiMatch = userIntegrations.find((u) => u.integrationId === item.id);
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-white/10 bg-[#0a0a0f] p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Terminal className="h-4 w-4 text-[#22d3ee]" />
                      <h3 className="font-mono text-sm font-semibold text-white">
                        {item.mcpServerConfig.serverName}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">{item.providerName}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {uiMatch?.status === 'connected' && (
                      <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                        Connected
                      </span>
                    )}
                    <span className="rounded-full border border-[#22d3ee]/30 bg-[#22d3ee]/10 px-2 py-0.5 text-[10px] text-[#22d3ee]">
                      {item.mcpServerConfig.isOfficialProviderServer ? 'Official' : 'Adapter'}
                    </span>
                  </div>
                </div>

                {/* Endpoints */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#040407] px-3 py-2 font-mono text-[11px]">
                    <span className="text-zinc-400 truncate">
                      HTTP: <span className="text-[#22d3ee]">{item.mcpServerConfig.endpointPath}</span>
                    </span>
                    <button
                      onClick={() =>
                        copyText(
                          `http-${item.id}`,
                          `http://localhost:3000${item.mcpServerConfig.endpointPath}`
                        )
                      }
                      className="ml-2 text-zinc-400 hover:text-white cursor-pointer"
                    >
                      {copiedKey === `http-${item.id}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#040407] px-3 py-2 font-mono text-[11px]">
                    <span className="text-zinc-400 truncate">
                      stdio: <span className="text-zinc-200">{item.mcpServerConfig.stdioCommand}</span>
                    </span>
                    <button
                      onClick={() => copyText(`stdio-${item.id}`, item.mcpServerConfig.stdioCommand)}
                      className="ml-2 text-zinc-400 hover:text-white cursor-pointer"
                    >
                      {copiedKey === `stdio-${item.id}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Tools */}
                <div className="flex flex-wrap gap-1.5">
                  {item.mcpServerConfig.tools.map((tool) => (
                    <span
                      key={tool.name}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 font-mono text-[10px] text-zinc-300"
                    >
                      {tool.requiresApproval && (
                        <ShieldAlert className="h-3 w-3 text-amber-300" />
                      )}
                      {tool.name}
                    </span>
                  ))}
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <button
                    onClick={() => probeMcpServer(item.id)}
                    disabled={probingId === item.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10 cursor-pointer"
                  >
                    <Play className="h-3 w-3 text-[#22d3ee]" />
                    {probingId === item.id ? 'Probing...' : 'Probe tools/list'}
                  </button>

                  <button
                    onClick={() => setSelectedIntegration(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#22d3ee]/10 border border-[#22d3ee]/30 px-3 py-1.5 text-xs font-medium text-[#22d3ee] hover:bg-[#22d3ee] hover:text-[#040407] transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    Configure / Studio
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Embedded Workspace & Audit Section */}
      <WorkspaceSection
        user={user}
        userIntegrations={userIntegrations}
        logs={logs}
        auditLogs={auditLogs}
        onOpenAuth={() => setAuthModalOpen(true)}
        onRefresh={loadData}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(u) => {
          setUser(u);
          loadData();
        }}
      />

      <IntegrationStudioModal
        key={selectedIntegration?.id ?? 'closed'}
        integration={selectedIntegration}
        user={user}
        onClose={() => setSelectedIntegration(null)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSavedIntegration={loadData}
      />
    </div>
  );
}
