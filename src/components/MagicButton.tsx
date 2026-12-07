import React from 'react';
import { Sparkles, Loader2, Lock, Zap, Unlock } from 'lucide-react';
import { useStore } from '../store/useStore';

export const MagicButton: React.FC = () => {
  const input = useStore((s) => s.input);
  const depth = useStore((s) => s.depth);
  const intensive = useStore((s) => s.intensive);
  const loading = useStore((s) => s.loading);
  const executingRecipe = useStore((s) => s.executingRecipe);
  const backendMode = useStore((s) => s.backendMode);
  const setDepth = useStore((s) => s.setDepth);
  const setIntensive = useStore((s) => s.setIntensive);
  const runMagic = useStore((s) => s.runMagic);
  const runDirectDecode = useStore((s) => s.runDirectDecode);

  const isMock = backendMode === 'mock';

  return (
    <div className="arcane-panel mt-4 flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
      {/* Primary Spell Invocation + Direct Decode Buttons */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => void runMagic()}
          disabled={loading || !input.trim()}
          className="spell-cast-btn animate-shimmer-flow animate-pulse-glow group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl border border-amber-300/60 px-5 py-3 font-arcane text-xs font-extrabold tracking-widest text-white transition hover:scale-[1.02] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-amber-400 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 disabled:animate-none dark:focus:ring-offset-[#07060e]"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              INVOKING…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 text-amber-200 transition-transform group-hover:rotate-12" />
              ✧ CAST MAGIC ✧
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => void runDirectDecode()}
          disabled={executingRecipe || !input.trim()}
          title="Identify and directly decode/decrypt (uses Key/IV/Nonce if provided)"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/60 bg-emerald-600/20 px-4 py-3 font-mono text-xs font-bold text-emerald-800 shadow-[0_0_14px_rgba(16,185,129,0.2)] transition hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-45 dark:text-emerald-300"
        >
          {executingRecipe ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Unlock className="h-4 w-4" />
          )}
          DECODE
        </button>
      </div>

      {/* Depth Slider & Intensive Overdrive */}
      <div className="flex flex-wrap items-center gap-5">
        <div className="flex items-center gap-3">
          <label
            htmlFor="magic-depth-slider"
            className="font-mono text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-amber-300/90"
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
            className="h-1.5 w-24 cursor-pointer appearance-none rounded-lg bg-stone-300 accent-amber-500 dark:bg-slate-800"
          />
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-amber-500/40 bg-amber-500/15 font-mono text-xs font-bold text-amber-700 dark:text-amber-300">
            {depth}
          </span>
        </div>

        {/* Intensive Mode Toggle */}
        <div
          className="group relative flex items-center gap-2"
          title={
            isMock
              ? 'Requires Live Vercel Python API'
              : 'Enable exhaustive cipher & brute-force decoding'
          }
        >
          <button
            type="button"
            role="switch"
            aria-checked={intensive}
            disabled={isMock}
            onClick={() => setIntensive(!intensive)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
              intensive
                ? 'border-fuchsia-400 bg-fuchsia-600 shadow-[0_0_12px_rgba(192,38,211,0.7)]'
                : 'border-stone-300 bg-stone-300 dark:border-slate-700 dark:bg-slate-800'
            } ${isMock ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'}`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition ${
                intensive ? 'translate-x-4' : 'translate-x-0.5'
              }`}
            />
          </button>
          <span className="inline-flex items-center gap-1 font-mono text-xs font-medium text-stone-600 dark:text-slate-300">
            <Zap
              className={`h-3 w-3 ${
                intensive ? 'text-fuchsia-400' : 'text-slate-500'
              }`}
            />
            Overdrive
            {isMock && <Lock className="h-3 w-3 text-amber-500/70" />}
          </span>

          {isMock && (
            <div className="pointer-events-none absolute -top-9 right-0 z-20 whitespace-nowrap rounded-md border border-amber-500/30 bg-[#0d0a1a] px-2 py-1 font-mono text-[10px] font-medium text-amber-200 opacity-0 shadow-lg transition group-hover:opacity-100">
              Requires real backend
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
