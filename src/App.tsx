import React, { useEffect, useState } from 'react';
import { ArcaneBackdrop } from './components/ArcaneBackdrop';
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
      const detail =
        event.error instanceof Error
          ? event.error.stack
          : `${event.filename}:${event.lineno}`;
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
      className={`arcane-grid-bg relative flex min-h-screen flex-col bg-[#f5f0e6] text-stone-900 transition-colors dark:bg-[#06050c] dark:text-emerald-50 ${
        terminalOpen ? 'pb-72' : 'pb-14'
      }`}
    >
      <ArcaneBackdrop />

      <div className="relative z-10 flex min-h-screen flex-col">
        <Header onOpenSettings={() => setSettingsOpen(true)} />

        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
          {activeTab === 'workbench' ? (
            <>
              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
                <div className="flex flex-col">
                  <InputPanel />
                  <MagicButton />
                </div>

                <ResultsPanel />
              </div>

              <Workspace />

              <OperationsPanel />
            </>
          ) : (
            <ScriptTester />
          )}
        </main>

        <footer className="border-t border-amber-600/25 bg-[#f5f0e6]/80 py-4 font-mono text-xs text-stone-600 backdrop-blur dark:border-amber-500/20 dark:bg-[#07060e]/85 dark:text-amber-300/70">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
            <span>◈ गुप्तLEKH // ARCANE HACKER GRIMOIRE — VERCEL + PYTHON ORACLE</span>
            <a
              href="#docs"
              onClick={(e) => {
                e.preventDefault();
                setSettingsOpen(true);
              }}
              className="text-emerald-700 hover:underline dark:text-emerald-400"
            >
              [Grimoire &amp; API Info]
            </a>
          </div>
        </footer>
      </div>

      <DebugTerminal />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ToastContainer />
    </div>
  );
};

export default App;
