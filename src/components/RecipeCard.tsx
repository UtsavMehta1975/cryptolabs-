import React from 'react';
import { ArrowRight, Check, Copy, Eye, Play } from 'lucide-react';
import type { MagicResult } from '../services/backend';
import { copyTextToClipboard } from '../utils/format';

interface RecipeCardProps {
  result: MagicResult;
  isSelected: boolean;
  onApply: (result: MagicResult) => void;
  onViewDetails: (result: MagicResult) => void;
  onCopied: () => void;
}

function getConfidenceColors(confidence: number): {
  bar: string;
  badge: string;
} {
  if (confidence >= 75) {
    return {
      bar: 'bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 shadow-[0_0_10px_rgba(16,185,129,0.6)]',
      badge:
        'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    };
  }
  if (confidence >= 45) {
    return {
      bar: 'bg-gradient-to-r from-amber-500 to-orange-400',
      badge:
        'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300',
    };
  }
  return {
    bar: 'bg-fuchsia-500/60',
    badge:
      'border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300',
  };
}

export const RecipeCard: React.FC<RecipeCardProps> = ({
  result,
  isSelected,
  onApply,
  onViewDetails,
  onCopied,
}) => {
  const [copied, setCopied] = React.useState(false);
  const colors = getConfidenceColors(result.confidence);

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(result.fullOutput);
    if (ok) {
      setCopied(true);
      onCopied();
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <article
      className={`rounded-xl border p-4 transition-all ${
        isSelected
          ? 'border-amber-400/80 bg-amber-500/10 shadow-[0_0_24px_rgba(245,158,11,0.18)] dark:bg-[#141028]'
          : 'border-amber-700/20 bg-stone-50/85 hover:border-emerald-500/50 dark:border-emerald-500/20 dark:bg-[#080612]/90 dark:hover:border-amber-400/50 dark:hover:shadow-[0_0_18px_rgba(16,185,129,0.12)]'
      }`}
    >
      {/* Top Row: Golden Rank Medallion + Rune Chain + Confidence */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex h-6 min-w-[28px] items-center justify-center rounded-md border border-amber-500/50 bg-amber-500/15 px-1.5 font-mono text-xs font-extrabold text-amber-800 dark:text-amber-300">
            #{result.rank}
          </span>

          {result.recipe.steps.map((step, idx) => (
            <React.Fragment key={`${step.operationId}_${idx}`}>
              <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                ◈ {step.operationName}
              </span>
              {idx < result.recipe.steps.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-amber-500/80" />
              )}
            </React.Fragment>
          ))}
        </div>

        <span
          className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold ${colors.badge}`}
        >
          {result.confidence}%
        </span>
      </div>

      {/* Confidence Glow Bar */}
      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-900">
        <div
          className={`h-full rounded-full transition-all duration-500 ${colors.bar}`}
          style={{ width: `${result.confidence}%` }}
        />
      </div>

      {/* Output Preview */}
      <pre className="mt-3 max-h-28 overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-amber-700/20 bg-white p-2.5 font-mono text-xs text-stone-900 dark:border-emerald-500/20 dark:bg-[#05040a] dark:text-emerald-200">
        {result.preview}
      </pre>

      {/* Metrics & Action Buttons */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-stone-500 dark:text-slate-400">
          ENTROPY:{' '}
          <strong className="text-amber-700 dark:text-amber-300">
            {result.metrics.entropy}
          </strong>{' '}
          · PRINTABLE:{' '}
          <strong className="text-emerald-700 dark:text-emerald-300">
            {Math.round(result.metrics.printableRatio * 100)}%
          </strong>
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onApply(result)}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-600 px-3 py-1.5 font-mono text-xs font-bold text-white shadow-[0_0_12px_rgba(16,185,129,0.3)] transition hover:bg-emerald-500"
          >
            <Play className="h-3 w-3" />
            Invoke
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-600/30 bg-white px-2.5 py-1.5 font-mono text-xs font-medium text-stone-700 transition hover:border-amber-400 dark:border-amber-500/30 dark:bg-[#110e20] dark:text-amber-200 dark:hover:bg-amber-500/15"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                Copy
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onViewDetails(result)}
            className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-500/30 bg-white px-2.5 py-1.5 font-mono text-xs font-medium text-stone-700 transition hover:border-fuchsia-400 dark:bg-[#110e20] dark:text-fuchsia-300 dark:hover:bg-fuchsia-500/15"
          >
            <Eye className="h-3 w-3" />
            Inspect
          </button>
        </div>
      </div>
    </article>
  );
};
