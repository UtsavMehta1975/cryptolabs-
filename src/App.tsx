import React, { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { InputPanel } from './components/InputPanel';
import { MagicButton } from './components/MagicButton';
import { ResultsPanel } from './components/ResultsPanel';
import { Workspace } from './components/Workspace';
import { OperationsPanel } from './components/OperationsPanel';
import { ScriptTester } from './components/ScriptTester';
import { DebugTerminal } from './components/DebugTerminal';
import { SettingsModal } from './components/SettingsModal';
import { ToastContainer } from './components/Toast';
import { useStore } from './store/useStore';

export const App: React.FC = () => {
  const theme = useStore((s) => s.settings.theme);
  const activeTab = useStore((s) => s.activeTab);
  const terminalOpen = useStore((s) => s.terminalOpen);
  const initBackend = useStore((s) => s.initBackend);
  const addLog = useStore((s) => s.addLog);
  const addIssue = useStore((s) => s.addIssue);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Sync Tailwind dark mode class with persisted store setting
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Probe Vercel Python backend health and load operations on mount
  useEffect(() => {
    void initBackend();
  }, [initBackend]);

  // Capture unhandled frontend runtime errors into the live Debug Terminal & Issues panel
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      const msg = event.message || 'Unhandled runtime error';
      const detail = event.error instanceof Error ? event.error.stack : `${event.filename}:${event.lineno}`;
      addLog('error', 'runtime', msg, detail);
      addIssue('error', 'Frontend Runtime', msg, detail);
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason =
        event.reason instanceof Error
          ? `${event.reason.message}\n${event.reason.stack ?? ''}`
          : String(event.reason);
      addLog('error', 'runtime', 'Unhandled Promise rejection', reason);
      addIssue('error', 'Unhandled Promise', reason);
    };

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, [addLog, addIssue]);

  return (
    <div
      className={`flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100 ${
        terminalOpen ? 'pb-72' : 'pb-14'
      }`}
    >
      <Header onOpenSettings={() => setSettingsOpen(true)} />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
        {activeTab === 'workbench' ? (
          <>
            {/* Two-panel responsive layout: Input + Magic Controls on left, Results on right */}
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
              <div className="flex flex-col">
                <InputPanel />
                <MagicButton />
              </div>

              <ResultsPanel />
            </div>

            {/* Workspace Section */}
            <Workspace />

            {/* Collapsible Manual Operations Section */}
            <OperationsPanel />
          </>
        ) : (
          <ScriptTester />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white/70 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>MagicChef – CryptoLekh (Vercel Frontend + Python API)</span>
          <div className="flex items-center gap-4">
            <a
              href="#docs"
              onClick={(e) => {
                e.preventDefault();
                setSettingsOpen(true);
              }}
              className="text-cyan-600 hover:underline dark:text-cyan-400"
            >
              Docs &amp; Backend Info
            </a>
          </div>
        </div>
      </footer>

      <DebugTerminal />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ToastContainer />
    </div>
  );
};

export default App;
