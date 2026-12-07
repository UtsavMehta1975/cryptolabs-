import React, { useState } from 'react';
import { Wand2, Clock, SearchX } from 'lucide-react';
import { useStore } from '../store/useStore';
import type { MagicResult } from '../services/backend';
import { RecipeCard } from './RecipeCard';
import { RecipeDetailsModal } from './RecipeDetailsModal';

export const ResultsPanel: React.FC = () => {
  const results = useStore((s) => s.results);
  const loading = useStore((s) => s.loading);
  const hasRunMagic = useStore((s) => s.hasRunMagic);
  const lastMagicMeta = useStore((s) => s.lastMagicMeta);
  const selectedRecipe = useStore((s) => s.selectedRecipe);
  const applyRecipe = useStore((s) => s.applyRecipe);
  const addToast = useStore((s) => s.addToast);

  const [detailResult, setDetailResult] = useState<MagicResult | null>(null);

  const handleApply = (result: MagicResult) => {
    void applyRecipe(result.recipe);
  };

  return (
    <section className="arcane-panel flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-amber-600/20 px-4 py-3 dark:border-amber-500/20">
        <div className="flex items-center gap-2">
          <Wand2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="font-arcane text-sm font-bold tracking-wider text-stone-900 dark:text-amber-200">
            ORACLE REVELATIONS
          </h2>
          {results.length > 0 && (
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              TOP {results.length}
            </span>
          )}
        </div>

        {lastMagicMeta && !loading && (
          <span className="inline-flex items-center gap-1 font-mono text-xs text-amber-700 dark:text-amber-300/80">
            <Clock className="h-3.5 w-3.5" />
            {lastMagicMeta.elapsedMs}ms
          </span>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 p-4">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="animate-pulse rounded-xl border border-amber-500/20 bg-stone-100 p-4 dark:bg-[#090714]"
              >
                <div className="flex items-center justify-between">
                  <div className="h-5 w-44 rounded bg-stone-200 dark:bg-emerald-950/60" />
                  <div className="h-5 w-12 rounded-full bg-stone-200 dark:bg-amber-950/60" />
                </div>
                <div className="mt-3 h-1.5 w-full rounded bg-stone-200 dark:bg-slate-800" />
                <div className="mt-3 h-14 w-full rounded-lg bg-stone-200 dark:bg-slate-900" />
              </div>
            ))}
          </div>
        ) : results.length > 0 ? (
          <div className="space-y-3">
            {results.map((result) => (
              <RecipeCard
                key={`${result.rank}_${result.recipe.id}`}
                result={result}
                isSelected={selectedRecipe?.id === result.recipe.id}
                onApply={handleApply}
                onViewDetails={setDetailResult}
                onCopied={() =>
                  addToast('success', 'Copied decoded revelation to clipboard.')
                }
              />
            ))}
          </div>
        ) : hasRunMagic ? (
          <div className="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-amber-600/35 px-6 text-center dark:border-amber-500/30">
            <SearchX className="h-9 w-9 text-amber-500/80" />
            <h3 className="mt-3 font-arcane text-sm font-bold tracking-wider text-stone-800 dark:text-amber-200">
              NO RUNE CHAINS MATCHED
            </h3>
            <p className="mt-1.5 max-w-sm font-mono text-xs text-stone-500 dark:text-slate-400">
              The scroll may already be plaintext, require a secret key/IV/nonce sigil, or need deeper recursion. Try raising Depth or using the Manual Spellbook below.
            </p>
          </div>
        ) : (
          <div className="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-emerald-600/30 px-6 text-center dark:border-emerald-500/25">
            <div className="relative flex h-20 w-20 items-center justify-center">
              <svg
                viewBox="0 0 100 100"
                className="h-20 w-20 animate-spin-slow text-amber-500"
                aria-hidden="true"
              >
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeDasharray="5 4"
                />
                <polygon
                  points="50,10 85,72 15,72"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="1.8"
                />
                <polygon
                  points="50,90 15,28 85,28"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="1.8"
                />
                <circle cx="50" cy="50" r="6" fill="#a855f7" />
              </svg>
            </div>
            <h3 className="mt-3 font-arcane text-sm font-bold tracking-widest text-stone-800 dark:text-amber-200">
              AWAITING INVOCATION
            </h3>
            <p className="mt-1.5 max-w-sm font-mono text-xs text-stone-500 dark:text-slate-400">
              Inscribe ciphertext on the left (or pick from{' '}
              <span className="text-amber-600 dark:text-amber-300">✧ Spells</span>)
              and click{' '}
              <span className="font-bold text-emerald-600 dark:text-emerald-300">
                ✧ CAST MAGIC SPELL ✧
              </span>{' '}
              to decode layers automatically.
            </p>
          </div>
        )}
      </div>

      <RecipeDetailsModal
        result={detailResult}
        onClose={() => setDetailResult(null)}
        onApply={handleApply}
      />
    </section>
  );
};
