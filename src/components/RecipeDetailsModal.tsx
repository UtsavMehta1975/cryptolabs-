import React, { useState } from 'react';
import { X, Copy, Check, ArrowRight, Play } from 'lucide-react';
import type { MagicResult } from '../services/backend';
import { copyTextToClipboard } from '../utils/format';

interface RecipeDetailsModalProps {
  result: MagicResult | null;
  onClose: () => void;
  onApply: (result: MagicResult) => void;
}

export const RecipeDetailsModal: React.FC<RecipeDetailsModalProps> = ({
  result,
  onClose,
  onApply,
}) => {
  const [copiedField, setCopiedField] = useState<'output' | 'json' | null>(null);

  if (!result) return null;

  const recipeJson = JSON.stringify(result.recipe, null, 2);

  const handleCopy = async (field: 'output' | 'json', text: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="arcane-panel flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-500/25 px-5 py-4">
          <div>
            <h3 className="font-arcane text-base font-bold tracking-wider text-stone-900 dark:text-amber-200">
              SPELL INSPECTION — RANK #{result.rank}
            </h3>
            <p className="font-mono text-xs text-stone-500 dark:text-emerald-400/75">
              // full decoded payload &amp; portable recipe JSON
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-stone-500 transition hover:bg-amber-500/15 hover:text-amber-300"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 overflow-y-auto p-5">
          <div>
            <h4 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Rune Chain
            </h4>
            <div className="flex flex-wrap items-center gap-1.5">
              {result.recipe.steps.map((step, idx) => (
                <React.Fragment key={`${step.operationId}_${idx}`}>
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    ◈ {step.operationName}
                  </span>
                  {idx < result.recipe.steps.length - 1 && (
                    <ArrowRight className="h-3.5 w-3.5 text-amber-500" />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-emerald-500/25 bg-stone-50 p-3 dark:bg-[#070511]">
              <div className="font-mono text-[10px] uppercase text-stone-500 dark:text-slate-400">
                Confidence
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-emerald-600 dark:text-emerald-400">
                {result.confidence}%
              </div>
            </div>
            <div className="rounded-lg border border-amber-500/25 bg-stone-50 p-3 dark:bg-[#070511]">
              <div className="font-mono text-[10px] uppercase text-stone-500 dark:text-slate-400">
                Printable
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-amber-700 dark:text-amber-300">
                {Math.round(result.metrics.printableRatio * 100)}%
              </div>
            </div>
            <div className="rounded-lg border border-fuchsia-500/25 bg-stone-50 p-3 dark:bg-[#070511]">
              <div className="font-mono text-[10px] uppercase text-stone-500 dark:text-slate-400">
                Entropy
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-fuchsia-700 dark:text-fuchsia-300">
                {result.metrics.entropy}
              </div>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Full Decoded Output
              </h4>
              <button
                type="button"
                onClick={() => void handleCopy('output', result.fullOutput)}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 px-2 py-1 font-mono text-xs text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300"
              >
                {copiedField === 'output' ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy Output
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-emerald-500/25 bg-stone-50 p-3 font-mono text-xs text-stone-900 dark:bg-[#05040a] dark:text-emerald-300">
              {result.fullOutput}
            </pre>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Recipe JSON
              </h4>
              <button
                type="button"
                onClick={() => void handleCopy('json', recipeJson)}
                className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 px-2 py-1 font-mono text-xs text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
              >
                {copiedField === 'json' ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy JSON
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-44 overflow-auto rounded-lg border border-amber-500/25 bg-stone-50 p-3 font-mono text-xs text-stone-800 dark:bg-[#05040a] dark:text-amber-300">
              {recipeJson}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-amber-500/20 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-300 px-4 py-2 font-mono text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(result);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 font-mono text-xs font-bold text-white shadow-[0_0_14px_rgba(16,185,129,0.4)] hover:bg-emerald-500"
          >
            <Play className="h-3.5 w-3.5" />
            Invoke into Workspace
          </button>
        </div>
      </div>
    </div>
  );
};
