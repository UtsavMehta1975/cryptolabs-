import React, { useState } from 'react';
import { Sparkles, Wand2, Clock, SearchX } from 'lucide-react';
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
    <section className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Wand2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Magic Results
          </h2>
          {results.length > 0 && (
            <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">
              Top {results.length}
            </span>
          )}
        </div>

        {lastMagicMeta && !loading && (
          <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5" />
            {lastMagicMeta.elapsedMs} ms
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
                className="animate-pulse rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex items-center justify-between">
                  <div className="h-5 w-40 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-5 w-12 rounded-full bg-slate-200 dark:bg-slate-800" />
                </div>
                <div className="mt-3 h-1.5 w-full rounded bg-slate-200 dark:bg-slate-800" />
                <div className="mt-3 h-14 w-full rounded-lg bg-slate-200 dark:bg-slate-800" />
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
                onCopied={() => addToast('success', 'Copied decoded output to clipboard.')}
              />
            ))}
          </div>
        ) : hasRunMagic ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 px-6 text-center dark:border-slate-700">
            <SearchX className="h-9 w-9 text-slate-400" />
            <h3 className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
              No decoding chains matched
            </h3>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              The input may already be plain text, encrypted with an unknown key, or require a deeper chain. Try increasing Depth or using Manual Operations below.
            </p>
          </div>
        ) : (
          <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 px-6 text-center dark:border-slate-800">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
              Ready to decode
            </h3>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              Paste encoded text or hex on the left (or pick a sample) and click{' '}
              <span className="font-semibold text-cyan-600 dark:text-cyan-400">
                ✨ Magic
              </span>{' '}
              to automatically discover ranked decoding recipes.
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
