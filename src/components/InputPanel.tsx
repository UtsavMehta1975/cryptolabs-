import React, { useRef, useState } from 'react';
import {
  Upload,
  Trash2,
  ScrollText,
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
      addToast('error', 'Scroll exceeds the 512 KB limit.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setInput(content);
      addToast('success', `Inscribed "${file.name}" (${formatByteCount(file.size)}).`);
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
    <section className="arcane-panel flex flex-col">
      {/* Panel Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-600/20 px-4 py-3 dark:border-amber-500/20">
        <div className="flex items-center gap-2">
          <ScrollText className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <h2 className="font-arcane text-sm font-bold tracking-wider text-stone-900 dark:text-amber-200">
            CIPHER INSCRIPTION
          </h2>
          <span className="hidden font-mono text-[10px] text-emerald-700/80 sm:inline dark:text-emerald-400/70">
            // input.raw
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Sample Picker */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSamplesOpen((o) => !o)}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-600/30 bg-amber-500/10 px-2.5 py-1.5 font-mono text-xs font-semibold text-amber-800 transition hover:bg-amber-500/20 dark:border-amber-500/35 dark:text-amber-300"
            >
              ✧ Spells
              <ChevronDown className="h-3.5 w-3.5" />
            </button>

            {samplesOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setSamplesOpen(false)}
                />
                <div className="absolute right-0 z-20 mt-1.5 w-68 rounded-xl border border-amber-500/40 bg-white p-1.5 shadow-2xl dark:bg-[#0d0a1a] dark:shadow-[0_0_25px_rgba(245,158,11,0.2)]">
                  {SAMPLE_INPUTS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => {
                        setInput(sample.value);
                        setSamplesOpen(false);
                      }}
                      className="w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-amber-500/10 dark:hover:bg-emerald-500/10"
                    >
                      <div className="font-mono text-xs font-bold text-stone-900 dark:text-amber-300">
                        ◈ {sample.label}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-slate-400">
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/30 bg-emerald-500/10 px-2.5 py-1.5 font-mono text-xs font-medium text-emerald-800 transition hover:bg-emerald-500/20 dark:border-emerald-500/30 dark:text-emerald-300"
          >
            <Upload className="h-3.5 w-3.5" />
            Load
          </button>

          {/* Clear */}
          <button
            type="button"
            onClick={clearInput}
            disabled={!input}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-100 px-2.5 py-1.5 font-mono text-xs font-medium text-stone-700 transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Purge
          </button>
        </div>
      </div>

      {/* Textarea */}
      <div className="p-4">
        <div className="relative">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={9}
            spellCheck={false}
            placeholder="> Inscribe Base64, Hex, hashes, PEM/PGP, JWE, classical ciphers, or compressed bytes... (Ctrl/⌘ + Enter to cast)"
            className="w-full resize-y rounded-xl border border-amber-700/25 bg-[#fbf8f1] p-3.5 font-mono text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 dark:border-emerald-500/25 dark:bg-[#05040a] dark:text-emerald-300 dark:placeholder:text-emerald-500/35 dark:focus:border-amber-400/70 dark:focus:ring-amber-500/20"
          />
        </div>

        {/* Secret Sigils: Optional Key / IV / Nonce / AAD */}
        <div className="mt-3 rounded-xl border border-amber-600/25 bg-amber-50/40 dark:border-fuchsia-500/25 dark:bg-[#090714]">
          <button
            type="button"
            onClick={() => setCryptoOpen((o) => !o)}
            className="flex w-full items-center justify-between px-3 py-2 font-mono text-xs font-medium text-stone-700 dark:text-amber-200/90"
          >
            <span className="inline-flex items-center gap-1.5">
              {cryptoOpen ? (
                <ChevronDown className="h-3.5 w-3.5 text-amber-500" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-amber-500" />
              )}
              <KeyRound className="h-3.5 w-3.5 text-fuchsia-500 dark:text-fuchsia-400" />
              Secret Sigils — Key / IV / Nonce / AAD
            </span>
            {activeCryptoCount > 0 && (
              <span className="rounded-full bg-fuchsia-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-fuchsia-700 dark:text-fuchsia-300">
                {activeCryptoCount} ACTIVE
              </span>
            )}
          </button>

          {cryptoOpen && (
            <div className="border-t border-amber-500/20 p-3 dark:border-fuchsia-500/20">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-stone-500 dark:text-amber-300/70">
                    Key (UTF-8 / Hex / PEM)
                  </label>
                  <input
                    type="text"
                    value={cryptoParams.key}
                    onChange={(e) => setCryptoParam('key', e.target.value)}
                    placeholder="secretkey or hex key"
                    className="w-full rounded-lg border border-amber-700/25 bg-white px-2.5 py-1.5 font-mono text-xs text-stone-900 focus:border-emerald-500 focus:outline-none dark:border-emerald-500/25 dark:bg-[#05040a] dark:text-emerald-200"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-stone-500 dark:text-amber-300/70">
                    IV (16-byte Hex for CBC)
                  </label>
                  <input
                    type="text"
                    value={cryptoParams.iv}
                    onChange={(e) => setCryptoParam('iv', e.target.value)}
                    placeholder="00112233..."
                    className="w-full rounded-lg border border-amber-700/25 bg-white px-2.5 py-1.5 font-mono text-xs text-stone-900 focus:border-emerald-500 focus:outline-none dark:border-emerald-500/25 dark:bg-[#05040a] dark:text-emerald-200"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-stone-500 dark:text-amber-300/70">
                    Nonce (12-byte Hex GCM/ChaCha)
                  </label>
                  <input
                    type="text"
                    value={cryptoParams.nonce}
                    onChange={(e) => setCryptoParam('nonce', e.target.value)}
                    placeholder="aabbccdd..."
                    className="w-full rounded-lg border border-amber-700/25 bg-white px-2.5 py-1.5 font-mono text-xs text-stone-900 focus:border-emerald-500 focus:outline-none dark:border-emerald-500/25 dark:bg-[#05040a] dark:text-emerald-200"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-stone-500 dark:text-amber-300/70">
                    AAD (Associated Data)
                  </label>
                  <input
                    type="text"
                    value={cryptoParams.aad}
                    onChange={(e) => setCryptoParam('aad', e.target.value)}
                    placeholder="optional header metadata"
                    className="w-full rounded-lg border border-amber-700/25 bg-white px-2.5 py-1.5 font-mono text-xs text-stone-900 focus:border-emerald-500 focus:outline-none dark:border-emerald-500/25 dark:bg-[#05040a] dark:text-emerald-200"
                  />
                </div>
              </div>
              {activeCryptoCount > 0 && (
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={clearCryptoParams}
                    className="font-mono text-[11px] font-medium text-rose-400 hover:underline"
                  >
                    [clear sigils]
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Recent Scrolls */}
        {recentInputs.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-stone-500 dark:text-amber-400/70">
              <History className="h-3 w-3" />
              RECENT:
            </span>
            {recentInputs.slice(0, 4).map((item, idx) => (
              <button
                key={`${idx}_${item.slice(0, 12)}`}
                type="button"
                onClick={() => setInput(item)}
                title={item}
                className="max-w-[160px] truncate rounded-md border border-amber-600/25 bg-stone-100 px-2 py-0.5 font-mono text-[11px] text-stone-700 transition hover:border-emerald-500/60 hover:text-emerald-700 dark:border-emerald-500/20 dark:bg-[#100d1f] dark:text-emerald-300/80 dark:hover:border-amber-400/60 dark:hover:text-amber-300"
              >
                {item}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Status Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-amber-600/20 bg-stone-100/80 px-4 py-2 font-mono text-[11px] text-stone-600 dark:border-amber-500/20 dark:bg-[#080612]/90 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <span>
            BYTES:{' '}
            <strong className="text-emerald-700 dark:text-emerald-400">
              {formatByteCount(byteCount)}
            </strong>
          </span>
          <span>
            LEN:{' '}
            <strong className="text-amber-700 dark:text-amber-300">
              {input.length}
            </strong>
          </span>
        </div>
        <div>
          SIGIL:{' '}
          <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
            {encodingHint}
          </span>
        </div>
      </div>
    </section>
  );
};
