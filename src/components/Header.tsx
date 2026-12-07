import React from 'react';
import {
  Settings,
  Sparkles,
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
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/20">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                MagicChef
              </h1>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                  backendMode === 'real'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                }`}
              >
                {backendMode === 'real' ? 'Vercel Python API' : 'Mock Fallback'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              CryptoLekh — Smart Decoding &amp; Script Lab
            </p>
          </div>
        </div>

        {/* Center Navigation Tabs */}
        <nav className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setActiveTab('workbench')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'workbench'
                ? 'bg-white text-cyan-700 shadow-sm dark:bg-slate-800 dark:text-cyan-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Magic Workbench
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('script-tester')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'script-tester'
                ? 'bg-white text-cyan-700 shadow-sm dark:bg-slate-800 dark:text-cyan-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Script Tester (Python)
          </button>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTerminal}
            title="Toggle Live Debug Terminal"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
              terminalOpen
                ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                : 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Terminal</span>
            {errorCount > 0 ? (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.2 font-mono text-[10px] font-bold text-white">
                {errorCount}
              </span>
            ) : issues.length > 0 ? (
              <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 font-mono text-[10px] font-bold text-amber-600 dark:text-amber-300">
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
                ? 'Switch to light mode'
                : 'Switch to dark mode'
            }
            className="rounded-lg border border-slate-200 bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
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
            title="Settings"
            className="rounded-lg border border-slate-200 bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {backendMode === 'mock' && !settings.dismissMockBanner && (
        <div className="border-t border-amber-500/25 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 sm:px-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                <strong>⚠️ Local Mock Fallback Active</strong> – Python API (<code>/api</code>) was unreachable. Check the <strong>Debug Terminal → Issues</strong> below for details.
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
