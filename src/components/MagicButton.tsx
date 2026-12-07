import React from 'react';
import { Sparkles, Loader2, Lock } from 'lucide-react';
import { useStore } from '../store/useStore';

export const MagicButton: React.FC = () => {
  const input = useStore((s) => s.input);
  const depth = useStore((s) => s.depth);
  const intensive = useStore((s) => s.intensive);
  const loading = useStore((s) => s.loading);
  const backendMode = useStore((s) => s.backendMode);
  const setDepth = useStore((s) => s.setDepth);
  const setIntensive = useStore((s) => s.setIntensive);
  const runMagic = useStore((s) => s.runMagic);

  const isMock = backendMode === 'mock';

  return (
    <div className="mt-4 flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
      {/* Primary Magic CTA */}
      <button
        type="button"
        onClick={() => void runMagic()}
        disabled={loading || !input.trim()}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-cyan-500/25 transition hover:from-cyan-400 hover:via-blue-500 hover:to-indigo-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-slate-900"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Analyzing…
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" />
            ✨ Magic
          </>
        )}
      </button>

      {/* Depth Slider & Intensive Toggle */}
      <div className="flex flex-wrap items-center gap-5">
        <div className="flex items-center gap-3">
          <label
            htmlFor="magic-depth-slider"
            className="text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            Depth
          </label>
          <input
            id="magic-depth-slider"
            type="range"
            min={1}
            max={5}
            step={1}
            value={depth}
            onChange={(e) => setDepth(Number(e.target.value))}
            className="h-1.5 w-24 cursor-pointer appearance-none rounded-lg bg-slate-200 accent-cyan-500 dark:bg-slate-700"
          />
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-cyan-500/15 font-mono text-xs font-bold text-cyan-700 dark:text-cyan-300">
            {depth}
          </span>
        </div>

        {/* Intensive Mode Toggle (disabled in mock with tooltip) */}
        <div
          className="group relative flex items-center gap-2"
          title={isMock ? 'Requires real backend' : 'Run exhaustive brute-force checks'}
        >
          <button
            type="button"
            role="switch"
            aria-checked={intensive}
            disabled={isMock}
            onClick={() => setIntensive(!intensive)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
              intensive
                ? 'bg-cyan-500'
                : 'bg-slate-300 dark:bg-slate-700'
            } ${isMock ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition ${
                intensive ? 'translate-x-4' : 'translate-x-1'
              }`}
            />
          </button>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Intensive mode
            {isMock && <Lock className="h-3 w-3 text-slate-400" />}
          </span>

          {isMock && (
            <div className="pointer-events-none absolute -top-9 right-0 z-20 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition group-hover:opacity-100 dark:bg-slate-700">
              Requires real backend
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
