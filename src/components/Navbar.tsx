'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, ShieldCheck, Terminal, User, LogOut } from 'lucide-react';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

interface NavbarProps {
  user: AuthUser | null;
  mcpHealthy: boolean | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function Navbar({ user, mcpHealthy, onOpenAuth, onLogout }: NavbarProps) {
  const pathname = usePathname();
  const isDashboard = pathname === '/dashboard';

  return (
    <header className="sticky top-4 z-40 mx-auto max-w-6xl px-4">
      <nav className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#0a0a0f]/85 px-4 py-2.5 backdrop-blur-xl shadow-2xl shadow-black/60">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#22d3ee]/30 bg-[#22d3ee]/10 text-[#22d3ee]">
            <Terminal className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-white">MCP-Core</span>
          <span className="hidden sm:inline-block rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
            v1.0
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-6 text-xs font-medium text-zinc-400">
          <Link
            href="/dashboard"
            className={`inline-flex items-center gap-1.5 transition-colors ${
              isDashboard ? 'text-[#22d3ee]' : 'hover:text-white'
            }`}
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            <span>Dashboard</span>
          </Link>
          <Link href="/#integrations" className="hover:text-white transition-colors">
            Integrations
          </Link>
          <Link href="/#mcp-infrastructure" className="hover:text-white transition-colors">
            MCP Servers
          </Link>
          <Link href="/#workspace" className="hover:text-white transition-colors">
            Workspace
          </Link>
          <Link href="/#security" className="hover:text-white transition-colors">
            Security
          </Link>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/dashboard"
            className="md:hidden flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:text-white"
          >
            <LayoutDashboard className="h-3.5 w-3.5 text-[#22d3ee]" />
            <span>Dashboard</span>
          </Link>

          <div
            className="hidden sm:flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] text-zinc-300"
            title="Live MCP Streamable HTTP Health"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                mcpHealthy === true
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                  : mcpHealthy === false
                  ? 'bg-rose-400'
                  : 'bg-zinc-500'
              }`}
            />
            <span className="font-mono">{mcpHealthy ? 'MCP Ready' : 'Checking MCP'}</span>
          </div>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10 transition-colors"
              >
                <User className="h-3.5 w-3.5 text-[#22d3ee]" />
                <span className="max-w-[110px] truncate">{user.name}</span>
              </Link>
              <button
                onClick={onLogout}
                title="Sign out"
                className="rounded-xl border border-white/10 bg-white/5 p-1.5 text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 rounded-xl border border-[#22d3ee]/30 bg-[#22d3ee]/10 px-3.5 py-1.5 text-xs font-medium text-[#22d3ee] hover:bg-[#22d3ee]/20 transition-colors cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </nav>
    </header>
  );
}
