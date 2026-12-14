'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Cpu,
  CreditCard,
  Lock,
  Mail,
  Search,
  Server,
  Sparkles,
  Terminal,
} from 'lucide-react';
import type { IntegrationCategoryId } from '@/lib/db/types';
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

interface McpCoreClientProps {
  initialIntegrations: IntegrationDefinition[];
  categories: Array<{ id: IntegrationCategoryId; name: string; description: string }>;
}

export function McpCoreClient({ initialIntegrations, categories }: McpCoreClientProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [selectedIntegration, setSelectedIntegration] = useState<IntegrationDefinition | null>(
    null
  );
  const [categoryFilter, setCategoryFilter] = useState<IntegrationCategoryId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mcpHealthy, setMcpHealthy] = useState<boolean | null>(null);
  const [copiedHeroCmd, setCopiedHeroCmd] = useState(false);

  const [userIntegrations, setUserIntegrations] = useState<UserIntegrationItem[]>([]);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditItem[]>([]);

  const loadUserSessionAndData = useCallback(async () => {
    try {
      const meRes = await fetch('/api/auth/me');
      const meData = await meRes.json();
      setUser(meData.user ?? null);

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
          setAuditLogs(logsData.auditLogs ?? []);
        }
      } else {
        setUserIntegrations([]);
        setLogs([]);
        setAuditLogs([]);
      }
    } catch {
      // ignore initial check error
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      await loadUserSessionAndData();
      try {
        const res = await fetch('/api/mcp/health');
        if (active) setMcpHealthy(res.ok);
      } catch {
        if (active) setMcpHealthy(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadUserSessionAndData]);

  const filteredIntegrations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialIntegrations.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.providerName.toLowerCase().includes(q) ||
        item.tagline.toLowerCase().includes(q) ||
        item.supportedCapabilities.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [initialIntegrations, categoryFilter, searchQuery]);

  async function handleLogout() {
    await fetch('/api/auth/me', { method: 'DELETE' });
    setUser(null);
    setUserIntegrations([]);
    setLogs([]);
    setAuditLogs([]);
  }

  async function copyHeroCommand() {
    await navigator.clipboard.writeText('npx tsx src/mcp/stdio-cli.ts --provider=claude');
    setCopiedHeroCmd(true);
    setTimeout(() => setCopiedHeroCmd(false), 1800);
  }

  function categoryIcon(cat: IntegrationCategoryId) {
    if (cat === 'ai-platforms') return <Cpu className="h-4 w-4 text-[#22d3ee]" />;
    if (cat === 'payments') return <CreditCard className="h-4 w-4 text-[#22d3ee]" />;
    return <Mail className="h-4 w-4 text-[#22d3ee]" />;
  }

  return (
    <div className="min-h-screen bg-[#040407] text-[#f4f4f5]">
      {/* Hero Atmosphere */}
      <div className="hero-atmosphere border-b border-white/10">
        <Navbar
          user={user}
          mcpHealthy={mcpHealthy}
          onOpenAuth={() => setAuthModalOpen(true)}
          onLogout={handleLogout}
        />

        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 pt-16 pb-14">
          <div className="max-w-3xl">
            <p className="text-xs font-medium tracking-wide text-zinc-400">
              The universal AI integration platform
            </p>
            <h1 className="mt-4 text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.05] text-white">
              The operating layer
              <br />
              <span className="text-[#22d3ee]">for AI integrations.</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm sm:text-base leading-relaxed text-zinc-400">
              AI models, MCP servers, payments, and email workflows. Give your application and
              coding agents verified integration prompts, live SDK adapters, and Streamable HTTP
              endpoints.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#integrations"
                className="inline-flex items-center gap-2 rounded-xl bg-[#22d3ee] px-5 py-2.5 text-xs font-semibold text-[#040407] hover:bg-[#67e8f9] transition-colors"
              >
                Explore Integrations
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <a
                href="#workspace"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.03] px-5 py-2.5 text-xs font-medium text-white hover:bg-white/[0.08] transition-colors"
              >
                Open Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>

            {/* Terminal Copy Bar */}
            <div className="mt-7 max-w-lg">
              <div className="text-[11px] text-zinc-500 mb-2">
                Guided MCP stdio · Claude, Antigravity, OpenAI &amp; Stripe
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#07070b]/90 px-4 py-2.5 font-mono text-xs">
                <div className="flex items-center gap-2.5 overflow-x-auto">
                  <span className="text-zinc-500">$</span>
                  <span className="text-zinc-200 whitespace-nowrap">
                    npx tsx src/mcp/stdio-cli.ts --provider=claude
                  </span>
                </div>
                <button
                  onClick={copyHeroCommand}
                  className="ml-3 shrink-0 text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  {copiedHeroCmd ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>

          {/* Supported Provider Badges */}
          <div className="mt-12">
            <div className="text-[11px] text-zinc-500 mb-3">
              Verified initial release providers
            </div>
            <div className="flex flex-wrap gap-2.5">
              {initialIntegrations.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setSelectedIntegration(item)}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0a0a0f]/90 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-[#22d3ee]/40 hover:bg-[#101018] transition-colors cursor-pointer"
                >
                  {categoryIcon(item.category)}
                  <span>{item.providerName}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Bento Stats Grid */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 rounded-2xl border border-white/10 bg-[#08080c]/80 divide-y lg:divide-y-0 lg:divide-x divide-white/10 overflow-hidden">
            <div className="p-5">
              <div className="text-2xl sm:text-3xl font-semibold text-white">
                {initialIntegrations.length}
              </div>
              <div className="mt-1 text-xs text-zinc-400">Verified Integrations</div>
            </div>
            <div className="p-5">
              <div className="text-2xl sm:text-3xl font-semibold text-white">4</div>
              <div className="mt-1 text-xs text-zinc-400">Integration Methods</div>
            </div>
            <div className="p-5">
              <div className="text-2xl sm:text-3xl font-semibold text-white">2</div>
              <div className="mt-1 text-xs text-zinc-400">MCP Transports (HTTP + stdio)</div>
            </div>
            <div className="p-5">
              <div className="text-2xl sm:text-3xl font-semibold text-white">AES-256</div>
              <div className="mt-1 text-xs text-zinc-400">GCM Encrypted Credential Vault</div>
            </div>
          </div>
        </section>
      </div>

      {/* 01 / Integration Catalog */}
      <section id="integrations" className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="font-mono text-xs text-[#22d3ee]">01 / Discover &amp; Integrate</span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Start with one integration.
              <br />
              Add another when you need it.
            </h2>
          </div>

          {/* Search & Category Filter */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search providers or capabilities..."
                className="w-full sm:w-64 rounded-xl border border-white/10 bg-[#0a0a0f] pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#22d3ee]/50 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setCategoryFilter('all')}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-[#22d3ee] text-[#040407]'
                : 'border border-white/10 bg-[#0a0a0f] text-zinc-400 hover:text-white'
            }`}
          >
            All ({initialIntegrations.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-[#22d3ee] text-[#040407]'
                  : 'border border-white/10 bg-[#0a0a0f] text-zinc-400 hover:text-white'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Integration Cards Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredIntegrations.map((item) => {
            const connected = userIntegrations.some(
              (ui) => ui.integrationId === item.id && ui.status === 'connected'
            );
            return (
              <div
                key={item.id}
                className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0a0a0f] p-5 hover:border-[#22d3ee]/35 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
                        {categoryIcon(item.category)}
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-white">{item.providerName}</h3>
                        <span className="text-[11px] text-zinc-500">{item.categoryLabel}</span>
                      </div>
                    </div>
                    {connected ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                        <Check className="h-3 w-3" /> Connected
                      </span>
                    ) : (
                      <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                        {item.authMethod}
                      </span>
                    )}
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-zinc-400">{item.description}</p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {item.supportedCapabilities.slice(0, 3).map((cap) => (
                      <span
                        key={cap}
                        className="rounded-lg border border-white/10 bg-black/30 px-2 py-0.5 text-[10px] text-zinc-400"
                      >
                        {cap}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-zinc-500">
                    {item.mcpServerConfig.tools.length} MCP tools
                  </span>
                  <button
                    onClick={() => setSelectedIntegration(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 border border-white/10 px-3.5 py-1.5 text-xs font-medium text-[#22d3ee] group-hover:bg-[#22d3ee] group-hover:text-[#040407] transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Open Studio
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Workspace Section */}
      <WorkspaceSection
        user={user}
        userIntegrations={userIntegrations}
        logs={logs}
        auditLogs={auditLogs}
        onOpenAuth={() => setAuthModalOpen(true)}
        onRefresh={loadUserSessionAndData}
      />

      {/* 03 / MCP & Security Architecture */}
      <section
        id="mcp-infrastructure"
        className="mx-auto max-w-6xl px-4 py-16 border-t border-white/10"
      >
        <div id="security" className="mb-8">
          <span className="font-mono text-xs text-[#22d3ee]">
            03 / Protocol &amp; Security Guarantees
          </span>
          <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Production-ready by default.
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-white/10 bg-[#0a0a0f] p-5 space-y-2">
            <Server className="h-5 w-5 text-[#22d3ee]" />
            <h3 className="text-sm font-semibold text-white">
              A. Official @modelcontextprotocol/sdk
            </h3>
            <p className="text-xs leading-relaxed text-zinc-400">
              Every provider exposes validated MCP tools over Streamable HTTP (`/api/mcp/[provider]`)
              and local stdio (`src/mcp/stdio-cli.ts`) with Zod input schemas.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0a0a0f] p-5 space-y-2">
            <Lock className="h-5 w-5 text-[#22d3ee]" />
            <h3 className="text-sm font-semibold text-white">
              B. Zero-Plaintext Vault &amp; OAuth 2.0
            </h3>
            <p className="text-xs leading-relaxed text-zinc-400">
              API keys and OAuth tokens are encrypted with AES-256-GCM before persistence,
              tenant-isolated per user &amp; app, and never returned to browser bundles.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0a0a0f] p-5 space-y-2">
            <Terminal className="h-5 w-5 text-[#22d3ee]" />
            <h3 className="text-sm font-semibold text-white">
              C. Approval Gates &amp; Webhooks
            </h3>
            <p className="text-xs leading-relaxed text-zinc-400">
              Payments, refunds, and email sends enforce explicit approval gates. Stripe and
              Razorpay webhooks verify cryptographic HMAC signatures before processing.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#040407] py-10">
        <div className="mx-auto max-w-6xl px-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[#22d3ee]" />
            <span className="font-semibold text-zinc-300">MCP-Core</span>
            <span>— Universal AI Integration Platform</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="/api/health" target="_blank" rel="noreferrer" className="hover:text-zinc-300">
              API Health
            </a>
            <a href="/api/mcp/health" target="_blank" rel="noreferrer" className="hover:text-zinc-300">
              MCP Health
            </a>
            <a href="#integrations" className="hover:text-zinc-300">
              Integrations
            </a>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(u) => {
          setUser(u);
          loadUserSessionAndData();
        }}
      />

      <IntegrationStudioModal
        key={selectedIntegration?.id ?? 'closed'}
        integration={selectedIntegration}
        user={user}
        onClose={() => setSelectedIntegration(null)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSavedIntegration={loadUserSessionAndData}
      />
    </div>
  );
}
