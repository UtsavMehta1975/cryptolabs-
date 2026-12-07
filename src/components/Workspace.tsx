import React, { useState } from 'react';
import {
  Terminal,
  Copy,
  Check,
  ArrowRight,
  Trash2,
  ArrowUpLeft,
  Loader2,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import {
  copyTextToClipboard,
  formatByteCount,
  getByteLength,
} from '../utils/format';

export const Workspace: React.FC = () => {
  const input = useStore((s) => s.input);
  const selectedRecipe = useStore((s) => s.selectedRecipe);
  const workspaceOutput = useStore((s) => s.workspaceOutput);
  const executingRecipe = useStore((s) => s.executingRecipe);
  const clearWorkspace = useStore((s) => s.clearWorkspace);
  const setInput = useStore((s) => s.setInput);
  const addToast = useStore((s) => s.addToast);

  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!workspaceOutput) return;
    const ok = await copyTextToClipboard(workspaceOutput);
    if (ok) {
      setCopied(true);
      addToast('success', 'Workspace output copied to clipboard.');
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleUseAsInput = () => {
    if (!workspaceOutput) return;
    setInput(workspaceOutput);
    addToast('info', 'Moved workspace output back into Input.');
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Workspace
          </h2>
          {selectedRecipe && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {selectedRecipe.steps.length}{' '}
              {selectedRecipe.steps.length === 1 ? 'operation' : 'operations'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUseAsInput}
            disabled={!workspaceOutput}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ArrowUpLeft className="h-3.5 w-3.5" />
            Use as Input
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={!workspaceOutput}
            className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </button>

          <button
            type="button"
            onClick={clearWorkspace}
            disabled={!selectedRecipe && !workspaceOutput}
            aria-label="Clear workspace"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-500/40 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        {executingRecipe ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500 dark:text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-cyan-500" />
            Executing recipe…
          </div>
        ) : selectedRecipe ? (
          <div className="space-y-4">
            {/* Applied Recipe Pill Chain */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/70">
              <span className="mr-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                Applied Recipe:
              </span>
              {selectedRecipe.steps.map((step, idx) => (
                <React.Fragment key={`${step.operationId}_${idx}`}>
                  <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-xs font-medium text-cyan-800 dark:text-cyan-300">
                    {step.operationName}
                  </span>
                  {idx < selectedRecipe.steps.length - 1 && (
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Side-by-side Input Summary & Full Output */}
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="lg:col-span-1">
                <div className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Source Input ({formatByteCount(getByteLength(input))})
                </div>
                <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  {input || '(empty)'}
                </pre>
              </div>

              <div className="lg:col-span-2">
                <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>Final Output</span>
                  <span className="font-mono">
                    {formatByteCount(getByteLength(workspaceOutput))} · {workspaceOutput.length} chars
                  </span>
                </div>
                <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-cyan-500/30 bg-slate-50 p-3 font-mono text-sm text-slate-900 dark:border-cyan-500/20 dark:bg-slate-950 dark:text-emerald-300">
                  {workspaceOutput}
                </pre>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Click <strong className="text-slate-700 dark:text-slate-200">Apply</strong> on any Magic result card—or build a manual recipe below—to inspect the full decoded output here.
          </div>
        )}
      </div>
    </section>
  );
};
