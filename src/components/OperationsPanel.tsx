import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Wrench,
  Plus,
  Play,
  X,
  Search,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import { useStore } from '../store/useStore';

export const OperationsPanel: React.FC = () => {
  const operations = useStore((s) => s.operations);
  const manualRecipe = useStore((s) => s.manualRecipe);
  const input = useStore((s) => s.input);
  const addManualStep = useStore((s) => s.addManualStep);
  const removeManualStep = useStore((s) => s.removeManualStep);
  const clearManualRecipe = useStore((s) => s.clearManualRecipe);
  const runManualRecipe = useStore((s) => s.runManualRecipe);

  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(operations.map((op) => op.category)));
    return ['All', ...unique];
  }, [operations]);

  const filteredOps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return operations.filter((op) => {
      const matchesCat =
        selectedCategory === 'All' || op.category === selectedCategory;
      const matchesQuery =
        !q ||
        op.name.toLowerCase().includes(q) ||
        op.description.toLowerCase().includes(q) ||
        op.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [operations, query, selectedCategory]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-xl"
      >
        <div className="flex items-center gap-2">
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronRight className="h-4 w-4 text-slate-500" />
          )}
          <Wrench className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Manual Operations &amp; Recipe Builder
          </h2>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
            {operations.length} available
          </span>
        </div>

        {manualRecipe.length > 0 && (
          <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
            {manualRecipe.length} queued
          </span>
        )}
      </button>

      {expanded && (
        <div className="space-y-4 border-t border-slate-200 p-4 dark:border-slate-800">
          {/* Manual Recipe Queue */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Manual Recipe Chain
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearManualRecipe}
                  disabled={manualRecipe.length === 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => void runManualRecipe()}
                  disabled={manualRecipe.length === 0 || !input.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Play className="h-3 w-3" />
                  Execute Recipe
                </button>
              </div>
            </div>

            {manualRecipe.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Click any operation below to append it to your custom chain, then click Execute Recipe to send the result to the Workspace.
              </p>
            ) : (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {manualRecipe.map((step, idx) => (
                  <React.Fragment key={`${step.operationId}_${idx}`}>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/35 bg-cyan-500/10 py-0.5 pl-2.5 pr-1.5 text-xs font-medium text-cyan-800 dark:text-cyan-300">
                      {step.operationName}
                      <button
                        type="button"
                        onClick={() => removeManualStep(idx)}
                        aria-label={`Remove ${step.operationName}`}
                        className="rounded-full p-0.5 hover:bg-cyan-500/20"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                    {idx < manualRecipe.length - 1 && (
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>

          {/* Search & Category Filter */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter operations…"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    selectedCategory === cat
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Operations Grid */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredOps.map((op) => (
              <button
                key={op.id}
                type="button"
                onClick={() => addManualStep(op)}
                className="group flex flex-col items-start rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-cyan-500/50 hover:bg-cyan-500/5 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-cyan-500/40"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 group-hover:text-cyan-700 dark:text-slate-100 dark:group-hover:text-cyan-300">
                    {op.name}
                  </span>
                  <div className="flex items-center gap-1">
                    {op.isStub && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        Stub
                      </span>
                    )}
                    <Plus className="h-3.5 w-3.5 text-slate-400 group-hover:text-cyan-500" />
                  </div>
                </div>
                <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  {op.category}
                </span>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {op.description}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
