import React, { useRef, useState } from 'react';
import {
  Upload,
  Trash2,
  FileCode2,
  History,
  ChevronDown,
  ChevronRight,
  KeyRound,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import {
  estimateEncodingHint,
  formatByteCount,
  getByteLength,
  SAMPLE_INPUTS,
} from '../utils/format';

export const InputPanel: React.FC = () => {
  const input = useStore((s) => s.input);
  const cryptoParams = useStore((s) => s.cryptoParams);
  const recentInputs = useStore((s) => s.recentInputs);
  const setInput = useStore((s) => s.setInput);
  const setCryptoParam = useStore((s) => s.setCryptoParam);
  const clearCryptoParams = useStore((s) => s.clearCryptoParams);
  const clearInput = useStore((s) => s.clearInput);
  const runMagic = useStore((s) => s.runMagic);
  const addToast = useStore((s) => s.addToast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [cryptoOpen, setCryptoOpen] = useState(false);

  const byteCount = getByteLength(input);
  const encodingHint = estimateEncodingHint(input);
  const activeCryptoCount = Object.values(cryptoParams).filter((v) =>
    v.trim()
  ).length;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 512 * 1024) {
      addToast('error', 'File exceeds the 512 KB demo limit.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setInput(content);
      addToast('success', `Loaded "${file.name}" (${formatByteCount(file.size)}).`);
    };
    reader.onerror = () => {
      addToast('error', `Failed to read "${file.name}".`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void runMagic();
    }
  };

  return (
    <section className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Panel Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <FileCode2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Input
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {/* Sample Picker */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSamplesOpen((o) => !o)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Samples
              <ChevronDown className="h-3.5 w-3.5" />
            </button>

            {samplesOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setSamplesOpen(false)}
                />
                <div className="absolute right-0 z-20 mt-1.5 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  {SAMPLE_INPUTS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => {
                        setInput(sample.value);
                        setSamplesOpen(false);
                      }}
                      className="w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {sample.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {sample.description}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Load File */}
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={handleFileChange}
            accept=".txt,.hex,.b64,.json,.log,.csv,.xml,*/*"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Upload className="h-3.5 w-3.5" />
            Load file
          </button>

          {/* Clear */}
          <button
            type="button"
            onClick={clearInput}
            disabled={!input}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-500/40 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Textarea */}
      <div className="p-4">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={9}
          spellCheck={false}
          placeholder="Paste Base64, Hex, hashes, PEM/PGP, JWE, ciphers, compressed hex, or ciphertext here... (Ctrl/⌘ + Enter to run Magic)"
          className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
        />

        {/* Optional Key / IV / Nonce / AAD drawer for CyberChefUniversalClassifier */}
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/50">
          <button
            type="button"
            onClick={() => setCryptoOpen((o) => !o)}
            className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            <span className="inline-flex items-center gap-1.5">
              {cryptoOpen ? (
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              )}
              <KeyRound className="h-3.5 w-3.5 text-cyan-500" />
              Optional Crypto Parameters (Key / IV / Nonce / AAD)
            </span>
            {activeCryptoCount > 0 && (
              <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-700 dark:text-cyan-300">
                {activeCryptoCount} set
              </span>
            )}
          </button>

          {cryptoOpen && (
            <div className="border-t border-slate-200 p-3 dark:border-slate-800">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Key (UTF-8, hex, or PEM)
                  </label>
                  <input
                    type="text"
                    value={cryptoParams.key}
                    onChange={(e) => setCryptoParam('key', e.target.value)}
                    placeholder="e.g. secretkey or hex key"
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    IV (hex for AES-CBC)
                  </label>
                  <input
                    type="text"
                    value={cryptoParams.iv}
                    onChange={(e) => setCryptoParam('iv', e.target.value)}
                    placeholder="16-byte hex IV"
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Nonce (hex for GCM/CTR/ChaCha20)
                  </label>
                  <input
                    type="text"
                    value={cryptoParams.nonce}
                    onChange={(e) => setCryptoParam('nonce', e.target.value)}
                    placeholder="12-byte hex nonce"
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    AAD (optional associated data)
                  </label>
                  <input
                    type="text"
                    value={cryptoParams.aad}
                    onChange={(e) => setCryptoParam('aad', e.target.value)}
                    placeholder="Additional authenticated data"
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              {activeCryptoCount > 0 && (
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={clearCryptoParams}
                    className="text-[11px] font-medium text-rose-500 hover:underline"
                  >
                    Clear crypto params
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Recent Inputs */}
        {recentInputs.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <History className="h-3 w-3" />
              Recent:
            </span>
            {recentInputs.slice(0, 4).map((item, idx) => (
              <button
                key={`${idx}_${item.slice(0, 12)}`}
                type="button"
                onClick={() => setInput(item)}
                title={item}
                className="max-w-[160px] truncate rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 transition hover:border-cyan-500/50 hover:text-cyan-700 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:text-cyan-300"
              >
                {item}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-slate-200 bg-slate-50/70 px-4 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <span>
            Size:{' '}
            <strong className="font-mono text-slate-700 dark:text-slate-200">
              {formatByteCount(byteCount)}
            </strong>
          </span>
          <span>
            Chars:{' '}
            <strong className="font-mono text-slate-700 dark:text-slate-200">
              {input.length}
            </strong>
          </span>
        </div>
        <div>
          Detected:{' '}
          <span className="rounded bg-cyan-500/10 px-1.5 py-0.5 font-medium text-cyan-700 dark:text-cyan-300">
            {encodingHint}
          </span>
        </div>
      </div>
    </section>
  );
};
