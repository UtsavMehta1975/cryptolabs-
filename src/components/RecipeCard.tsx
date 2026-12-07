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
      bar: 'bg-emerald-500',
      badge: 'text-emerald-700 bg-emerald-500/15 dark:text-emerald-300',
    };
  }
  if (confidence >= 45) {
    return {
      bar: 'bg-amber-500',
      badge: 'text-amber-700 bg-amber-500/15 dark:text-amber-300',
    };
  }
  return {
    bar: 'bg-slate-400 dark:bg-slate-500',
    badge: 'text-slate-600 bg-slate-200 dark:text-slate-300 dark:bg-slate-800',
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
      className={`rounded-xl border p-4 transition ${
        isSelected
          ? 'border-cyan-500 bg-cyan-500/5 shadow-sm shadow-cyan-500/10 dark:border-cyan-400/70 dark:bg-cyan-950/20'
          : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-slate-700'
      }`}
    >
      {/* Top Row: Rank + Operation Chain Pills + Confidence Score */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-md bg-slate-200 px-1.5 font-mono text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            #{result.rank}
          </span>

          {result.recipe.steps.map((step, idx) => (
            <React.Fragment key={`${step.operationId}_${idx}`}>
              <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-xs font-medium text-cyan-800 dark:text-cyan-300">
                {step.operationName}
              </span>
              {idx < result.recipe.steps.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              )}
            </React.Fragment>
          ))}
        </div>

        <span
          className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${colors.badge}`}
        >
          {result.confidence}%
        </span>
      </div>

      {/* Confidence Progress Bar */}
      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-300 ${colors.bar}`}
          style={{ width: `${result.confidence}%` }}
        />
      </div>

      {/* Output Preview */}
      <pre className="mt-3 max-h-28 overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
        {result.preview}
      </pre>

      {/* Action Buttons */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Entropy: <strong className="font-mono">{result.metrics.entropy}</strong> · Printable:{' '}
          <strong className="font-mono">
            {Math.round(result.metrics.printableRatio * 100)}%
          </strong>
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onApply(result)}
            className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-cyan-500"
          >
            <Play className="h-3 w-3" />
            Apply
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-500" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                Copy output
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onViewDetails(result)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Eye className="h-3 w-3" />
            View details
          </button>
        </div>
      </div>
    </article>
  );
};
