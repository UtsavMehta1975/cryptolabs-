import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  BookOpen,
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
    <section className="arcane-panel">
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left transition hover:bg-amber-500/5"
      >
        <div className="flex items-center gap-2">
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-amber-500" />
          ) : (
            <ChevronRight className="h-4 w-4 text-amber-500" />
          )}
          <BookOpen className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <h2 className="font-arcane text-sm font-bold tracking-wider text-stone-900 dark:text-amber-200">
            MANUAL SPELLBOOK // OPERATIONS
          </h2>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            {operations.length} runes
          </span>
        </div>

        {manualRecipe.length > 0 && (
          <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-700 dark:text-amber-300">
            {manualRecipe.length} queued
          </span>
        )}
      </button>

      {expanded && (
        <div className="space-y-4 border-t border-amber-600/20 p-4 dark:border-amber-500/20">
          {/* Manual Recipe Queue */}
          <div className="rounded-xl border border-amber-500/25 bg-stone-100/80 p-3 dark:bg-[#080612]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Custom Rune Sequence
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearManualRecipe}
                  disabled={manualRecipe.length === 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-mono text-xs text-stone-600 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => void runManualRecipe()}
                  disabled={manualRecipe.length === 0 || !input.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 font-mono text-xs font-bold text-white shadow-[0_0_12px_rgba(16,185,129,0.3)] transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Play className="h-3 w-3" />
                  Cast Chain
                </button>
              </div>
            </div>

            {manualRecipe.length === 0 ? (
              <p className="mt-2 font-mono text-xs text-stone-500 dark:text-slate-400">
                Select any rune below to append it to your custom sequence, then click Cast Chain.
              </p>
            ) : (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {manualRecipe.map((step, idx) => (
                  <React.Fragment key={`${step.operationId}_${idx}`}>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 py-0.5 pl-2.5 pr-1.5 font-mono text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                      ◈ {step.operationName}
                      <button
                        type="button"
                        onClick={() => removeManualStep(idx)}
                        aria-label={`Remove ${step.operationName}`}
                        className="rounded-full p-0.5 hover:bg-emerald-500/20"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                    {idx < manualRecipe.length - 1 && (
                      <ArrowRight className="h-3.5 w-3.5 text-amber-500" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>

          {/* Search & Category Filter */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-amber-500/70" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search runes & ciphers…"
                className="w-full rounded-lg border border-amber-700/25 bg-stone-50 py-1.5 pl-8 pr-3 font-mono text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-500 focus:outline-none dark:border-emerald-500/25 dark:bg-[#05040a] dark:text-emerald-200"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                    selectedCategory === cat
                      ? 'border border-amber-400/60 bg-amber-500/20 text-amber-800 dark:text-amber-300'
                      : 'border border-stone-300 bg-stone-100 text-stone-600 hover:border-emerald-500/40 dark:border-slate-800 dark:bg-[#0d0a1a] dark:text-slate-300'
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
                className="group flex flex-col items-start rounded-xl border border-amber-700/20 bg-stone-50/80 p-3 text-left transition hover:border-emerald-500/60 hover:bg-emerald-500/5 dark:border-emerald-500/20 dark:bg-[#080612] dark:hover:border-amber-400/60 dark:hover:shadow-[0_0_16px_rgba(245,158,11,0.12)]"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-stone-900 group-hover:text-emerald-700 dark:text-emerald-200 dark:group-hover:text-amber-300">
                    ◈ {op.name}
                  </span>
                  <div className="flex items-center gap-1">
                    {op.isStub && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300">
                        Stub
                      </span>
                    )}
                    <Plus className="h-3.5 w-3.5 text-amber-500 transition-transform group-hover:rotate-90" />
                  </div>
                </div>
                <span className="mt-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-700/75 dark:text-amber-400/70">
                  {op.category}
                </span>
                <p className="mt-1.5 text-[11px] leading-relaxed text-stone-500 dark:text-slate-400">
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
