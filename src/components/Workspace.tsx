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
    addToast('info', 'Moved decoded output back into Cipher Inscription.');
  };

  return (
    <section className="arcane-panel">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-600/20 px-4 py-3 dark:border-amber-500/20">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="font-arcane text-sm font-bold tracking-wider text-stone-900 dark:text-amber-200">
            DECODED SANCTUM
          </h2>
          <span className="hidden font-mono text-[10px] text-emerald-700/80 sm:inline dark:text-emerald-400/70">
            // workspace.out
          </span>
          {selectedRecipe && (
            <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              {selectedRecipe.steps.length}{' '}
              {selectedRecipe.steps.length === 1 ? 'rune' : 'runes'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUseAsInput}
            disabled={!workspaceOutput}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-600/30 bg-amber-500/10 px-2.5 py-1.5 font-mono text-xs font-medium text-amber-800 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-35 dark:border-amber-500/30 dark:text-amber-300"
          >
            <ArrowUpLeft className="h-3.5 w-3.5" />
            Re-Cast as Input
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={!workspaceOutput}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-600 px-3 py-1.5 font-mono text-xs font-bold text-white shadow-[0_0_12px_rgba(16,185,129,0.28)] transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-35"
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
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-stone-100 px-2.5 py-1.5 font-mono text-xs font-medium text-stone-700 transition hover:border-rose-500/50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        {executingRecipe ? (
          <div className="flex items-center justify-center gap-2 py-10 font-mono text-sm text-emerald-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Chanting spell chain…
          </div>
        ) : selectedRecipe ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-amber-500/25 bg-stone-100 px-3 py-2 dark:bg-[#080612]">
              <span className="mr-1 font-mono text-[11px] font-semibold uppercase text-amber-700 dark:text-amber-400">
                Active Chain:
              </span>
              {selectedRecipe.steps.map((step, idx) => (
                <React.Fragment key={`${step.operationId}_${idx}`}>
                  <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    ◈ {step.operationName}
                  </span>
                  {idx < selectedRecipe.steps.length - 1 && (
                    <ArrowRight className="h-3.5 w-3.5 text-amber-500" />
                  )}
                </React.Fragment>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <div className="lg:col-span-1">
                <div className="mb-1.5 font-mono text-[11px] text-stone-500 dark:text-amber-300/70">
                  RAW_SCROLL ({formatByteCount(getByteLength(input))})
                </div>
                <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-amber-700/20 bg-stone-50 p-3 font-mono text-xs text-stone-600 dark:border-slate-800 dark:bg-[#05040a] dark:text-slate-400">
                  {input || '(empty)'}
                </pre>
              </div>

              <div className="lg:col-span-2">
                <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-stone-500 dark:text-emerald-300/80">
                  <span>REVEALED_OUTPUT</span>
                  <span>
                    {formatByteCount(getByteLength(workspaceOutput))} ·{' '}
                    {workspaceOutput.length} chars
                  </span>
                </div>
                <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-emerald-500/40 bg-stone-50 p-3.5 font-mono text-sm text-stone-900 shadow-inner dark:bg-[#040308] dark:text-emerald-300 dark:shadow-[inset_0_0_24px_rgba(16,185,129,0.08)]">
                  {workspaceOutput}
                </pre>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-6 text-center font-mono text-xs text-stone-500 dark:text-slate-400">
            Click <strong className="text-emerald-600 dark:text-emerald-300">Invoke</strong> on any Oracle Revelation—or forge a custom chain in the Manual Spellbook below—to manifest the full plaintext here.
          </div>
        )}
      </div>
    </section>
  );
};
