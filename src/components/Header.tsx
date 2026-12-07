import React from 'react';
import {
  Settings,
  X,
  AlertTriangle,
  Moon,
  Sun,
  Terminal,
  FlaskConical,
  Wand2,
} from 'lucide-react';
import { useStore } from '../store/useStore';

interface HeaderProps {
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenSettings }) => {
  const backendMode = useStore((s) => s.backendMode);
  const settings = useStore((s) => s.settings);
  const activeTab = useStore((s) => s.activeTab);
  const issues = useStore((s) => s.issues);
  const terminalOpen = useStore((s) => s.terminalOpen);
  const setActiveTab = useStore((s) => s.setActiveTab);
  const toggleTerminal = useStore((s) => s.toggleTerminal);
  const dismissMockBanner = useStore((s) => s.dismissMockBanner);
  const toggleTheme = useStore((s) => s.toggleTheme);

  const errorCount = issues.filter((i) => i.severity === 'error').length;

  return (
    <header className="sticky top-0 z-30 border-b border-amber-600/30 bg-[#f7f2e8]/90 backdrop-blur-md dark:border-amber-500/25 dark:bg-[#07060e]/90 dark:shadow-[0_4px_24px_rgba(0,0,0,0.65)]">
      {/* Top gilded/neon accent hairline */}
      <div className="h-[2px] w-full bg-gradient-to-r from-emerald-500 via-amber-400 to-fuchsia-500 opacity-85" />

      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand Sigil + Arcane Title */}
        <div className="flex items-center gap-3">
          <div className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/50 bg-[#0d0a1a] shadow-[0_0_20px_rgba(245,158,11,0.28)]">
            <svg
              viewBox="0 0 64 64"
              className="h-8 w-8 animate-spin-slow"
              aria-hidden="true"
            >
              <circle
                cx="32"
                cy="32"
                r="27"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <polygon
                points="32,8 53,44 11,44"
                fill="none"
                stroke="#10b981"
                strokeWidth="2"
              />
              <polygon
                points="32,56 11,20 53,20"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2"
              />
              <circle cx="32" cy="32" r="4" fill="#a855f7" />
            </svg>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-arcane bg-gradient-to-r from-amber-600 via-emerald-600 to-purple-700 bg-clip-text text-xl font-extrabold tracking-wider text-transparent dark:from-amber-300 dark:via-emerald-300 dark:to-fuchsia-400">
                <span lang="hi">गुप्त</span>LEKH
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                  backendMode === 'real'
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    backendMode === 'real'
                      ? 'bg-emerald-400 animate-pulse'
                      : 'bg-amber-400'
                  }`}
                />
                {backendMode === 'real' ? 'Python Oracle Live' : 'Mock Scroll'}
              </span>
            </div>
            <p className="font-mono text-[11px] tracking-wide text-stone-600 dark:text-emerald-400/75">
              ◈ गुप्तLEKH // ARCANE HACKER GRIMOIRE
            </p>
          </div>
        </div>

        {/* Center Navigation Tabs */}
        <nav className="flex items-center gap-1 rounded-xl border border-amber-600/30 bg-stone-200/70 p-1 dark:border-amber-500/25 dark:bg-[#100d1f]">
          <button
            type="button"
            onClick={() => setActiveTab('workbench')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-mono text-xs font-semibold transition ${
              activeTab === 'workbench'
                ? 'border border-emerald-500/40 bg-white text-emerald-700 shadow-[0_0_15px_rgba(16,185,129,0.2)] dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-amber-200'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Spell Workbench
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('script-tester')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-mono text-xs font-semibold transition ${
              activeTab === 'script-tester'
                ? 'border border-amber-500/50 bg-white text-amber-700 shadow-[0_0_15px_rgba(245,158,11,0.22)] dark:bg-amber-500/15 dark:text-amber-300'
                : 'text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-emerald-300'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Rune Script Lab
          </button>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTerminal}
            title="Toggle Live Hacker Debug Terminal"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 font-mono text-xs font-semibold transition ${
              terminalOpen
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 shadow-[0_0_14px_rgba(16,185,129,0.25)] dark:text-emerald-300'
                : 'border-amber-600/30 bg-stone-200/70 text-stone-700 hover:border-emerald-500/40 dark:border-amber-500/25 dark:bg-[#110e20] dark:text-slate-300 dark:hover:text-emerald-300'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">&gt;_ Console</span>
            {errorCount > 0 ? (
              <span className="rounded-full bg-rose-600 px-1.5 font-mono text-[10px] font-bold text-white shadow-[0_0_10px_rgba(244,63,94,0.7)]">
                {errorCount}
              </span>
            ) : issues.length > 0 ? (
              <span className="rounded-full bg-amber-500/25 px-1.5 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300">
                {issues.length}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            title={
              settings.theme === 'dark'
                ? 'Switch to Parchment Light Mode'
                : 'Switch to Obsidian Hacker Mode'
            }
            className="rounded-lg border border-amber-600/30 bg-stone-200/70 p-2 text-amber-700 transition hover:border-amber-500/60 dark:border-amber-500/25 dark:bg-[#110e20] dark:text-amber-300 dark:hover:bg-amber-500/15"
          >
            {settings.theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            title="Grimoire Settings"
            className="rounded-lg border border-amber-600/30 bg-stone-200/70 p-2 text-stone-700 transition hover:border-emerald-500/50 dark:border-amber-500/25 dark:bg-[#110e20] dark:text-emerald-300 dark:hover:bg-emerald-500/15"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {backendMode === 'mock' && !settings.dismissMockBanner && (
        <div className="border-t border-amber-500/30 bg-amber-100/90 px-4 py-2 font-mono text-xs text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 sm:px-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
              <span>
                <strong>[FALLBACK_ACTIVE]</strong> Python Oracle (<code>/api</code>) unreachable — running local mock spells. Inspect <strong>&gt;_ Console → Issues</strong> below.
              </span>
            </div>
            <button
              type="button"
              onClick={dismissMockBanner}
              aria-label="Dismiss mock backend notice"
              className="rounded p-1 text-amber-700 transition hover:bg-amber-200/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
