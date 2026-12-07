import React, { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { InputPanel } from './components/InputPanel';
import { MagicButton } from './components/MagicButton';
import { ResultsPanel } from './components/ResultsPanel';
import { Workspace } from './components/Workspace';
import { OperationsPanel } from './components/OperationsPanel';
import { SettingsModal } from './components/SettingsModal';
import { ToastContainer } from './components/Toast';
import { useStore } from './store/useStore';

export const App: React.FC = () => {
  const theme = useStore((s) => s.settings.theme);
  const loadOperations = useStore((s) => s.loadOperations);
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

  // Fetch available operations from backendService on mount
  useEffect(() => {
    void loadOperations();
  }, [loadOperations]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Header onOpenSettings={() => setSettingsOpen(true)} />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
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
      </main>

      <footer className="border-t border-slate-200 bg-white/70 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>MagicChef – Demo (CryptoLekh)</span>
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

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ToastContainer />
    </div>
  );
};

export default App;
