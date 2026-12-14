'use client';

import { useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { AuthUser } from './Navbar';

export interface UserIntegrationItem {
  id: string;
  integrationId: string;
  appName: string;
  environment: string;
  status: 'connected' | 'configured' | 'error' | 'disconnected';
  lastTestedAt: string | null;
  lastError: string | null;
  updatedAt: string;
  credentials: Array<{ keyName: string; maskedPreview: string }>;
}

export interface LogItem {
  id: string;
  integrationId: string;
  action: string;
  status: string;
  durationMs: number | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface AuditItem {
  id: string;
  action: string;
  resourceType: string;
  createdAt: string;
}

interface WorkspaceSectionProps {
  user: AuthUser | null;
  userIntegrations: UserIntegrationItem[];
  logs: LogItem[];
  auditLogs: AuditItem[];
  onOpenAuth: () => void;
  onRefresh: () => void;
}

export function WorkspaceSection({
  user,
  userIntegrations,
  logs,
  auditLogs,
  onOpenAuth,
  onRefresh,
}: WorkspaceSectionProps) {
  const [testingId, setTestingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [activeLogTab, setActiveLogTab] = useState<'integrations' | 'logs' | 'audit'>(
    'integrations'
  );

  async function handleTest(id: string) {
    setTestingId(id);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/user-integrations/${id}/test`, { method: 'POST' });
      const data = await res.json();
      setStatusMessage(res.ok ? data.detail : data.error);
      onRefresh();
    } finally {
      setTestingId(null);
    }
  }

  async function handleDisconnect(id: string) {
    await fetch(`/api/user-integrations/${id}`, { method: 'DELETE' });
    setStatusMessage('Integration disconnected and credentials wiped.');
    onRefresh();
  }

  return (
    <section id="workspace" className="mx-auto max-w-6xl px-4 py-16 border-t border-white/10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs text-[#22d3ee]">02 / Workspace &amp; Security</span>
          <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Manage connected integrations.
          </h2>
          <p className="mt-1.5 text-sm text-zinc-400">
            Tenant-isolated per application &amp; environment. Secrets are AES-256-GCM encrypted at
            rest.
          </p>
        </div>

        {user && (
          <div className="flex gap-1 rounded-xl border border-white/10 bg-[#0a0a0f] p-1">
            {(
              [
                { id: 'integrations', label: `Connections (${userIntegrations.length})` },
                { id: 'logs', label: `Execution Logs (${logs.length})` },
                { id: 'audit', label: `Audit Trail (${auditLogs.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveLogTab(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  activeLogTab === tab.id
                    ? 'bg-white/10 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {!user ? (
        <div className="rounded-2xl border border-white/10 bg-[#0a0a0f] p-8 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-[#22d3ee]" />
          <h3 className="mt-3 text-base font-semibold text-white">
            Sign in to access your encrypted integration vault
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-zinc-400">
            Store encrypted API keys or Gmail OAuth 2.0 tokens per app, run live connection checks,
            and inspect audit logs.
          </p>
          <button
            onClick={onOpenAuth}
            className="mt-5 rounded-xl bg-[#22d3ee] px-5 py-2.5 text-xs font-semibold text-[#040407] hover:bg-[#67e8f9] transition-colors cursor-pointer"
          >
            Sign In / Create Account
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {statusMessage && (
            <div className="rounded-xl border border-[#22d3ee]/30 bg-[#22d3ee]/10 px-4 py-2.5 text-xs text-[#22d3ee]">
              {statusMessage}
            </div>
          )}

          {activeLogTab === 'integrations' && (
            <>
              {userIntegrations.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-[#0a0a0f]/60 p-8 text-center text-xs text-zinc-400">
                  No integrations configured yet. Click any provider above and open{' '}
                  <span className="text-white font-medium">3. SDK / API &amp; Test</span> to
                  connect.
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {userIntegrations.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-white/10 bg-[#0a0a0f] p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-white capitalize">
                              {item.integrationId}
                            </span>
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                              {item.appName} · {item.environment}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-xs">
                            {item.status === 'connected' ? (
                              <span className="inline-flex items-center gap-1 text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Connected
                              </span>
                            ) : item.status === 'error' ? (
                              <span className="inline-flex items-center gap-1 text-rose-400">
                                <AlertCircle className="h-3.5 w-3.5" /> Error
                              </span>
                            ) : (
                              <span className="text-amber-300 capitalize">{item.status}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleTest(item.id)}
                            disabled={testingId === item.id}
                            className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-white/10 cursor-pointer"
                          >
                            <RefreshCw
                              className={`h-3 w-3 ${testingId === item.id ? 'animate-spin' : ''}`}
                            />
                            Test
                          </button>
                          <button
                            onClick={() => handleDisconnect(item.id)}
                            title="Disconnect & Wipe Credentials"
                            className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {item.credentials.length > 0 && (
                        <div className="space-y-1 rounded-xl border border-white/10 bg-black/40 p-2.5">
                          {item.credentials.map((cred) => (
                            <div
                              key={cred.keyName}
                              className="flex items-center justify-between font-mono text-[11px]"
                            >
                              <span className="flex items-center gap-1 text-zinc-400">
                                <KeyRound className="h-3 w-3 text-[#22d3ee]" />
                                {cred.keyName}
                              </span>
                              <span className="text-zinc-300">{cred.maskedPreview}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {item.lastError && (
                        <p className="text-[11px] text-rose-300 bg-rose-500/10 rounded-lg px-2.5 py-1.5">
                          {item.lastError}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeLogTab === 'logs' && (
            <div className="rounded-2xl border border-white/10 bg-[#0a0a0f] overflow-hidden">
              {logs.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500">
                  No integration execution logs recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <Activity className="h-3.5 w-3.5 text-[#22d3ee]" />
                        <span className="font-mono text-white">{log.integrationId}</span>
                        <span className="text-zinc-400">{log.action}</span>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-[11px]">
                        <span
                          className={
                            log.status === 'success'
                              ? 'text-emerald-400'
                              : log.status === 'error'
                              ? 'text-rose-400'
                              : 'text-amber-300'
                          }
                        >
                          {log.status}
                        </span>
                        {log.durationMs !== null && (
                          <span className="text-zinc-500">{log.durationMs}ms</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeLogTab === 'audit' && (
            <div className="rounded-2xl border border-white/10 bg-[#0a0a0f] overflow-hidden">
              {auditLogs.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500">
                  No security audit events recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {auditLogs.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between px-4 py-3 text-xs"
                    >
                      <span className="font-mono text-zinc-200">{a.action}</span>
                      <span className="font-mono text-[11px] text-zinc-500">
                        {new Date(a.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
