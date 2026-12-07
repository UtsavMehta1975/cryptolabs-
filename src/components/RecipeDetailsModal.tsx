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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Recipe Details (Rank #{result.rank})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Full decoded output and portable recipe JSON
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="space-y-5 overflow-y-auto p-5">
          {/* Operation Chain */}
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Operation Chain
            </h4>
            <div className="flex flex-wrap items-center gap-1.5">
              {result.recipe.steps.map((step, idx) => (
                <React.Fragment key={`${step.operationId}_${idx}`}>
                  <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-800 dark:text-cyan-300">
                    {step.operationName}
                  </span>
                  {idx < result.recipe.steps.length - 1 && (
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Heuristic Metrics */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Confidence
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-cyan-600 dark:text-cyan-400">
                {result.confidence}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Printable Ratio
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                {Math.round(result.metrics.printableRatio * 100)}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Shannon Entropy
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                {result.metrics.entropy}
              </div>
            </div>
          </div>

          {/* Full Output */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Full Output
              </h4>
              <button
                type="button"
                onClick={() => void handleCopy('output', result.fullOutput)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {copiedField === 'output' ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-500" />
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
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
              {result.fullOutput}
            </pre>
          </div>

          {/* Recipe JSON */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Recipe JSON
              </h4>
              <button
                type="button"
                onClick={() => void handleCopy('json', recipeJson)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {copiedField === 'json' ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-500" />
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
            <pre className="max-h-44 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-cyan-300">
              {recipeJson}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(result);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-cyan-500"
          >
            <Play className="h-3.5 w-3.5" />
            Apply to Workspace
          </button>
        </div>
      </div>
    </div>
  );
};
