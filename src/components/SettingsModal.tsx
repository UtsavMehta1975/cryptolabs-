import React from 'react';
import { X, Moon, Sun, Trash2, Server, RotateCcw } from 'lucide-react';
import { useStore } from '../store/useStore';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
  const settings = useStore((s) => s.settings);
  const backendMode = useStore((s) => s.backendMode);
  const setTheme = useStore((s) => s.setTheme);
  const clearLocalStorage = useStore((s) => s.clearLocalStorage);
  const restoreMockBanner = useStore((s) => s.restoreMockBanner);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Settings
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 p-5">
          {/* Appearance */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Appearance
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  settings.theme === 'dark'
                    ? 'border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
                }`}
              >
                <Moon className="h-4 w-4" />
                Dark Mode
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  settings.theme === 'light'
                    ? 'border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
                }`}
              >
                <Sun className="h-4 w-4" />
                Light Mode
              </button>
            </div>
          </div>

          {/* Backend Status */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Backend Mode
            </label>
            <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Server
                    className={`h-4 w-4 ${
                      backendMode === 'real' ? 'text-emerald-500' : 'text-amber-500'
                    }`}
                  />
                  {backendMode === 'real'
                    ? 'Vercel Python API (/api)'
                    : 'Local Mock (Fallback)'}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    backendMode === 'real'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {backendMode.toUpperCase()}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                Production calculations live in the single file{' '}
                <code className="rounded bg-slate-200 px-1 py-0.5 font-mono text-[10px] dark:bg-slate-800">
                  backend/calculator.py
                </code>{' '}
                and are served on Vercel via{' '}
                <code className="rounded bg-slate-200 px-1 py-0.5 font-mono text-[10px] dark:bg-slate-800">
                  api/index.py
                </code>
                .
              </p>
              {settings.dismissMockBanner && (
                <button
                  type="button"
                  onClick={restoreMockBanner}
                  className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium text-cyan-600 hover:underline dark:text-cyan-400"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restore mock-backend banner
                </button>
              )}
            </div>
          </div>

          {/* Storage */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Local Data
            </label>
            <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="pr-3">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Clear localStorage
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Resets saved inputs, recent history, depth, and theme.
                </div>
              </div>
              <button
                type="button"
                onClick={clearLocalStorage}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
