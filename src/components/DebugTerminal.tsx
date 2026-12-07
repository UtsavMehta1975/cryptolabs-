import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Terminal as TerminalIcon,
  AlertTriangle,
  Activity,
  Trash2,
  Copy,
  Check,
  RefreshCw,
  ChevronUp,
  ChevronDown,
  Maximize2,
  Minimize2,
  CheckCircle2,
  XCircle,
  Info,
} from 'lucide-react';
import { useStore, type LogLevel } from '../store/useStore';
import { copyTextToClipboard } from '../utils/format';

type TerminalTab = 'console' | 'issues' | 'health';
type LogFilter = 'all' | 'errors' | 'api' | 'script';

function levelBadge(level: LogLevel): { label: string; cls: string } {
  switch (level) {
    case 'req':
      return {
        label: 'REQ',
        cls: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
      };
    case 'res':
      return {
        label: 'RES',
        cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      };
    case 'warn':
      return {
        label: 'WARN',
        cls: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      };
    case 'error':
      return {
        label: 'ERR',
        cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      };
    default:
      return {
        label: 'INFO',
        cls: 'bg-slate-700/60 text-slate-300 border-slate-600',
      };
  }
}

export const DebugTerminal: React.FC = () => {
  const terminalOpen = useStore((s) => s.terminalOpen);
  const toggleTerminal = useStore((s) => s.toggleTerminal);
  const logs = useStore((s) => s.logs);
  const issues = useStore((s) => s.issues);
  const health = useStore((s) => s.health);
  const backendMode = useStore((s) => s.backendMode);
  const checkingHealth = useStore((s) => s.checkingHealth);
  const clearLogs = useStore((s) => s.clearLogs);
  const clearIssues = useStore((s) => s.clearIssues);
  const checkBackendHealth = useStore((s) => s.checkBackendHealth);
  const setBackendMode = useStore((s) => s.setBackendMode);
  const addToast = useStore((s) => s.addToast);

  const [tab, setTab] = useState<TerminalTab>('console');
  const [filter, setFilter] = useState<LogFilter>('all');
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const errorCount = useMemo(
    () => issues.filter((i) => i.severity === 'error').length,
    [issues]
  );

  const filteredLogs = useMemo(() => {
    if (filter === 'all') return logs;
    if (filter === 'errors') {
      return logs.filter((l) => l.level === 'error' || l.level === 'warn');
    }
    if (filter === 'api') {
      return logs.filter((l) => l.source === 'api' || l.source === 'mock');
    }
    return logs.filter((l) => l.source === 'script');
  }, [logs, filter]);

  useEffect(() => {
    if (tab === 'console' && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [filteredLogs.length, tab, terminalOpen]);

  const handleCopyLogs = async () => {
    const dump = logs
      .map(
        (l) =>
          `[${l.timestamp}] [${l.level.toUpperCase()}] [${l.source}] ${l.message}${
            l.durationMs !== undefined ? ` (${l.durationMs}ms)` : ''
          }${l.details ? `\n  ${l.details}` : ''}`
      )
      .join('\n');
    const ok = await copyTextToClipboard(dump || '(no logs)');
    if (ok) {
      setCopied(true);
      addToast('success', 'Copied debug terminal logs.');
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <section
      aria-label="Live Debug Terminal"
      className="fixed bottom-0 left-0 right-0 z-40 border-t-2 border-amber-500/50 bg-[#05040b]/95 text-emerald-100 shadow-[0_-10px_40px_rgba(0,0,0,0.85)] backdrop-blur-md"
    >
      {/* Top Bar */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 border-b border-emerald-500/20 bg-[#0a0816]/95 px-3 py-2 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleTerminal}
            className="inline-flex items-center gap-2 rounded-md px-2 py-1 font-mono text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/15"
          >
            <TerminalIcon className="h-3.5 w-3.5 text-amber-400" />
            <span>root@cryptolekh:~$</span>
            {terminalOpen ? (
              <ChevronDown className="h-3.5 w-3.5 text-amber-400/80" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5 text-amber-400/80" />
            )}
          </button>

          {/* Live Backend Pill */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
              backendMode === 'real'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                backendMode === 'real' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            {backendMode === 'real'
              ? health?.runtime || 'Vercel Python API'
              : 'Local Mock Fallback'}
          </span>

          {/* Sub-tabs */}
          {terminalOpen && (
            <div className="ml-1 flex items-center gap-1 rounded-lg border border-amber-500/25 bg-[#05040b] p-0.5">
              <button
                type="button"
                onClick={() => setTab('console')}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  tab === 'console'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-amber-200'
                }`}
              >
                Console ({logs.length})
              </button>

              <button
                type="button"
                onClick={() => setTab('issues')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  tab === 'issues'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-slate-400 hover:text-amber-200'
                }`}
              >
                <AlertTriangle
                  className={`h-3 w-3 ${
                    errorCount > 0
                      ? 'text-rose-400'
                      : issues.length > 0
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }`}
                />
                Issues
                <span
                  className={`rounded-full px-1.5 font-mono text-[10px] ${
                    errorCount > 0
                      ? 'bg-rose-500/25 text-rose-300'
                      : issues.length > 0
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                  }`}
                >
                  {issues.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTab('health')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                  tab === 'health'
                    ? 'bg-slate-800 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Activity className="h-3 w-3" />
                Health
              </button>
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void checkBackendHealth()}
            disabled={checkingHealth}
            title="Re-run backend health check"
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3 w-3 ${checkingHealth ? 'animate-spin' : ''}`}
            />
            Ping API
          </button>

          {terminalOpen && (
            <>
              <button
                type="button"
                onClick={() => void handleCopyLogs()}
                title="Copy terminal logs"
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                Copy
              </button>

              <button
                type="button"
                onClick={() => (tab === 'issues' ? clearIssues() : clearLogs())}
                title={tab === 'issues' ? 'Clear issues' : 'Clear console'}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:border-rose-500/50 hover:text-rose-300"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>

              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                title={expanded ? 'Compact height' : 'Expand height'}
                className="rounded-md border border-slate-700 bg-slate-800 p-1 text-slate-300 transition hover:bg-slate-700"
              >
                {expanded ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Body */}
      {terminalOpen && (
        <div
          className={`mx-auto max-w-7xl transition-all ${
            expanded ? 'h-96' : 'h-52'
          } flex flex-col`}
        >
          {tab === 'console' && (
            <>
              {/* Filter Bar */}
              <div className="flex items-center gap-1.5 border-b border-slate-800/80 bg-slate-950 px-4 py-1.5 text-[11px]">
                <span className="text-slate-500">Filter:</span>
                {(['all', 'errors', 'api', 'script'] as LogFilter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`rounded px-2 py-0.5 capitalize transition ${
                      filter === f
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              {/* Log Stream */}
              <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto px-4 py-2 font-mono text-xs space-y-1.5"
              >
                {filteredLogs.length === 0 ? (
                  <div className="py-8 text-center text-slate-500">
                    $ waiting for events… run Magic, execute a recipe, or test a Python script.
                  </div>
                ) : (
                  filteredLogs.map((entry) => {
                    const badge = levelBadge(entry.level);
                    return (
                      <div
                        key={entry.id}
                        className="rounded border border-slate-800/70 bg-slate-900/50 px-2.5 py-1.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] text-slate-500">
                            {entry.timestamp}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.2 text-[10px] font-bold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                          <span className="text-[10px] text-cyan-400/90">
                            [{entry.source}]
                          </span>
                          <span
                            className={`flex-1 break-all ${
                              entry.level === 'error'
                                ? 'text-rose-300'
                                : entry.level === 'warn'
                                  ? 'text-amber-200'
                                  : 'text-slate-200'
                            }`}
                          >
                            {entry.message}
                          </span>
                          {entry.durationMs !== undefined && (
                            <span className="text-[10px] text-slate-400">
                              {entry.durationMs}ms
                            </span>
                          )}
                        </div>
                        {entry.details && (
                          <pre className="mt-1.5 max-h-36 overflow-auto whitespace-pre-wrap break-all rounded bg-black/50 p-2 text-[11px] text-slate-300">
                            {entry.details}
                          </pre>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {tab === 'issues' && (
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
              {issues.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-xs text-emerald-400">
                  <CheckCircle2 className="h-7 w-7 mb-1.5" />
                  <p className="font-semibold">No project issues detected</p>
                  <p className="text-slate-400 mt-0.5">
                    Backend API, libraries, and frontend runtime are healthy.
                  </p>
                </div>
              ) : (
                issues.map((issue) => (
                  <div
                    key={issue.id}
                    className={`rounded-lg border p-3 text-xs ${
                      issue.severity === 'error'
                        ? 'border-rose-500/40 bg-rose-950/30'
                        : issue.severity === 'warning'
                          ? 'border-amber-500/40 bg-amber-950/25'
                          : 'border-sky-500/30 bg-sky-950/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {issue.severity === 'error' ? (
                          <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
                        ) : issue.severity === 'warning' ? (
                          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                        ) : (
                          <Info className="h-4 w-4 text-sky-400 shrink-0" />
                        )}
                        <span className="font-semibold text-slate-100">
                          {issue.source}
                        </span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                          {issue.severity}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500">
                        {issue.timestamp}
                      </span>
                    </div>
                    <p className="mt-1.5 text-slate-200">{issue.message}</p>
                    {issue.details && (
                      <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap break-all rounded bg-black/50 p-2 font-mono text-[11px] text-slate-300">
                        {issue.details}
                      </pre>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'health' && (
            <div className="flex-1 overflow-y-auto px-4 py-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    Active Backend
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-cyan-300">
                    {backendMode === 'real'
                      ? 'Vercel Python API (/api)'
                      : 'Local Mock (Fallback)'}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    Runtime: {health?.runtime ?? 'Checking…'}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void setBackendMode('real')}
                      className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-300 hover:bg-cyan-500/20"
                    >
                      Use Live API
                    </button>
                    <button
                      type="button"
                      onClick={() => void setBackendMode('mock')}
                      className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
                    >
                      Force Mock
                    </button>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    Single Calculation File
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-emerald-300">
                    {health?.calculatorFile ?? 'backend/calculator.py'}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    Endpoint: {health?.endpoint ?? '/api/health'}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Checked:{' '}
                    {health?.checkedAt
                      ? new Date(health.checkedAt).toLocaleTimeString()
                      : '—'}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    Python Crypto &amp; Compression Libraries
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {health?.libraries ? (
                      Object.entries(health.libraries).map(([lib, ok]) => (
                        <span
                          key={lib}
                          className={`rounded-full border px-2 py-0.5 font-mono text-[11px] ${
                            ok
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                          }`}
                        >
                          {lib}: {ok ? 'ready' : 'missing'}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-500">Checking…</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
