import React, { useRef, useState } from 'react';
import {
  Play,
  Upload,
  Download,
  RotateCcw,
  Loader2,
  GitCompare,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Code2,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import {
  API_BASE_URL,
  mockBackendService,
  realBackendService,
} from '../services/backend';

interface PyodideInstance {
  runPythonAsync: (code: string) => Promise<unknown>;
  globals: {
    set: (key: string, value: unknown) => void;
    delete: (key: string) => void;
  };
}

declare global {
  interface Window {
    loadPyodide?: (config?: { indexURL?: string }) => Promise<PyodideInstance>;
  }
}

const PYODIDE_CDN = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';

const STARTER_PYTHON_SCRIPT = `# Paste or edit your new Python backend script here!
# Works with either:
#   - class CyberChefUniversalClassifier with identify(self, data, key=None, iv=None, nonce=None, aad="")
#   - OR a top-level function identify(data, ...) / calculate(data, ...)
#
# Runs safely inside your browser via Python WebAssembly (Pyodide).

import base64
import binascii
import urllib.parse


class CyberChefUniversalClassifier:
    def identify(self, data: str, key=None, iv=None, nonce=None, aad="") -> str:
        cleaned = (data or "").strip()
        if not cleaned:
            return "Empty input"

        # Example: Base64 detection
        try:
            padded = cleaned + "=" * (-len(cleaned) % 4)
            decoded = base64.b64decode(padded, validate=True).decode("utf-8")
            if decoded.isprintable():
                return f"This is Base64 encoding (Decoded: {decoded})"
        except Exception:
            pass

        # Example: Hex detection
        try:
            raw = bytes.fromhex(cleaned.replace(" ", "").replace("0x", ""))
            decoded = raw.decode("utf-8")
            if decoded.isprintable():
                return f"This is Hex encoding (Decoded: {decoded})"
        except Exception:
            pass

        # Example: URL percent decoding
        if "%" in cleaned:
            unq = urllib.parse.unquote(cleaned)
            if unq != cleaned:
                return f"This is URL Percent Encoding (Decoded: {unq})"

        return f"Unrecognized pattern: {cleaned}"
`;

let pyodidePromise: Promise<PyodideInstance> | null = null;

function loadPyodideRuntime(): Promise<PyodideInstance> {
  if (pyodidePromise) return pyodidePromise;

  pyodidePromise = new Promise<PyodideInstance>((resolve, reject) => {
    const startInit = () => {
      if (!window.loadPyodide) {
        reject(new Error('Pyodide loader failed to initialize.'));
        return;
      }
      window
        .loadPyodide({ indexURL: PYODIDE_CDN })
        .then(resolve)
        .catch(reject);
    };

    if (window.loadPyodide) {
      startInit();
      return;
    }

    const script = document.createElement('script');
    script.src = `${PYODIDE_CDN}pyodide.js`;
    script.async = true;
    script.onload = startInit;
    script.onerror = () =>
      reject(
        new Error('Failed to load Python WASM runtime (Pyodide) from CDN.')
      );
    document.head.appendChild(script);
  });

  return pyodidePromise;
}

const PYTHON_RUNNER_HARNESS = `
import io
import inspect
import json
import sys
import traceback

_stdout_buf = io.StringIO()
_stderr_buf = io.StringIO()
_orig_out, _orig_err = sys.stdout, sys.stderr
sys.stdout, sys.stderr = _stdout_buf, _stderr_buf

_result = {"ok": False, "output": "", "stdout": "", "stderr": "", "error": "", "entrypoint": ""}

try:
    _ns = {"__name__": "__script_tester__"}
    exec(_USER_CODE, _ns)

    _args_map = {
        "data": _TEST_INPUT,
        "key": _TEST_KEY or None,
        "iv": _TEST_IV or None,
        "nonce": _TEST_NONCE or None,
        "aad": _TEST_AAD or "",
    }

    def _call_smart(fn):
        sig = inspect.signature(fn)
        params = list(sig.parameters.values())
        if len(params) == 0:
            return fn()
        if len(params) == 1:
            return fn(_TEST_INPUT)
        kwargs = {}
        for p in params[1:]:
            if p.name in _args_map:
                kwargs[p.name] = _args_map[p.name]
        return fn(_TEST_INPUT, **kwargs)

    if "CyberChefUniversalClassifier" in _ns and callable(_ns["CyberChefUniversalClassifier"]):
        _inst = _ns["CyberChefUniversalClassifier"]()
        _out = _call_smart(_inst.identify)
        _result["entrypoint"] = "CyberChefUniversalClassifier().identify(...)"
        _result["output"] = "" if _out is None else str(_out)
        _result["ok"] = True
    elif "identify" in _ns and callable(_ns["identify"]):
        _out = _call_smart(_ns["identify"])
        _result["entrypoint"] = "identify(...)"
        _result["output"] = "" if _out is None else str(_out)
        _result["ok"] = True
    elif "calculate" in _ns and callable(_ns["calculate"]):
        _out = _call_smart(_ns["calculate"])
        _result["entrypoint"] = "calculate(...)"
        _result["output"] = "" if _out is None else str(_out)
        _result["ok"] = True
    else:
        _result["entrypoint"] = "module top-level exec"
        _result["output"] = _stdout_buf.getvalue().strip() or "(Executed cleanly — define CyberChefUniversalClassifier.identify() or identify() to return a value)"
        _result["ok"] = True
except Exception:
    _result["ok"] = False
    _result["error"] = traceback.format_exc()
finally:
    sys.stdout, sys.stderr = _orig_out, _orig_err
    _result["stdout"] = _stdout_buf.getvalue()
    _result["stderr"] = _stderr_buf.getvalue()

json.dumps(_result)
`;

export const ScriptTester: React.FC = () => {
  const backendMode = useStore((s) => s.backendMode);
  const addLog = useStore((s) => s.addLog);
  const addIssue = useStore((s) => s.addIssue);
  const addToast = useStore((s) => s.addToast);

  const [code, setCode] = useState(STARTER_PYTHON_SCRIPT);
  const [testInput, setTestInput] = useState(
    'SGVsbG8gZnJvbSBDcnlwdG9MZWtoIQ=='
  );
  const [testKey, setTestKey] = useState('');
  const [testIv, setTestIv] = useState('');
  const [testNonce, setTestNonce] = useState('');
  const [testAad, setTestAad] = useState('');

  const [runningScript, setRunningScript] = useState(false);
  const [pyStatus, setPyStatus] = useState<'idle' | 'loading' | 'ready'>('idle');
  const [scriptResult, setScriptResult] = useState<{
    ok: boolean;
    output: string;
    stdout: string;
    stderr: string;
    error: string;
    entrypoint: string;
    elapsedMs: number;
  } | null>(null);

  const [comparingLive, setComparingLive] = useState(false);
  const [liveResult, setLiveResult] = useState<{
    verdict: string;
    elapsedMs: number;
    mode: 'mock' | 'real';
    error?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadScript = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setCode(content);
      addLog('info', 'script', `Loaded Python file "${file.name}" (${content.length} chars) into Script Tester.`);
      addToast('success', `Loaded "${file.name}".`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadScript = () => {
    const blob = new Blob([code], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'calculator.py';
    a.click();
    URL.revokeObjectURL(url);
    addToast('success', 'Downloaded script as calculator.py.');
  };

  const handleRunCustomScript = async () => {
    setRunningScript(true);
    const started = performance.now();

    try {
      if (pyStatus !== 'ready') {
        setPyStatus('loading');
        addLog('info', 'script', 'Loading Python WASM runtime (Pyodide) in browser…');
      }

      const pyodide = await loadPyodideRuntime();
      setPyStatus('ready');

      pyodide.globals.set('_USER_CODE', code);
      pyodide.globals.set('_TEST_INPUT', testInput);
      pyodide.globals.set('_TEST_KEY', testKey);
      pyodide.globals.set('_TEST_IV', testIv);
      pyodide.globals.set('_TEST_NONCE', testNonce);
      pyodide.globals.set('_TEST_AAD', testAad);

      const rawJson = String(await pyodide.runPythonAsync(PYTHON_RUNNER_HARNESS));
      const parsed = JSON.parse(rawJson) as {
        ok: boolean;
        output: string;
        stdout: string;
        stderr: string;
        error: string;
        entrypoint: string;
      };

      const elapsedMs = Math.round(performance.now() - started);
      setScriptResult({ ...parsed, elapsedMs });

      if (parsed.ok) {
        addLog(
          'res',
          'script',
          `Custom Python ran via ${parsed.entrypoint}`,
          parsed.output + (parsed.stdout ? `\n[stdout]\n${parsed.stdout}` : ''),
          elapsedMs
        );
      } else {
        addLog('error', 'script', 'Custom Python script raised an exception', parsed.error, elapsedMs);
        addIssue('error', 'Script Tester (Python)', 'Custom script execution failed', parsed.error);
      }
    } catch (err) {
      const elapsedMs = Math.round(performance.now() - started);
      const msg = err instanceof Error ? err.message : String(err);
      pyodidePromise = null;
      setPyStatus('idle');
      setScriptResult({
        ok: false,
        output: '',
        stdout: '',
        stderr: '',
        error: msg,
        entrypoint: 'pyodide-init',
        elapsedMs,
      });
      addLog('error', 'script', `Pyodide error: ${msg}`, undefined, elapsedMs);
      addIssue('error', 'Script Tester Runtime', msg);
    } finally {
      setRunningScript(false);
    }
  };

  const handleRunLiveBackend = async () => {
    setComparingLive(true);
    const svc = backendMode === 'real' ? realBackendService : mockBackendService;
    const started = performance.now();
    addLog(
      'req',
      backendMode === 'real' ? 'api' : 'mock',
      `POST ${backendMode === 'real' ? `${API_BASE_URL}/classify` : 'mock://classify'} (Script Tester comparison)`
    );

    try {
      const res = await svc.classify({
        input: testInput,
        key: testKey || undefined,
        iv: testIv || undefined,
        nonce: testNonce || undefined,
        aad: testAad || undefined,
      });
      const elapsed = Math.round(performance.now() - started);
      setLiveResult({
        verdict: res.verdict,
        elapsedMs: res.elapsedMs,
        mode: res.backendMode,
      });
      addLog(
        'res',
        backendMode === 'real' ? 'api' : 'mock',
        `Live backend verdict: ${res.verdict}`,
        undefined,
        elapsed
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setLiveResult({
        verdict: '',
        elapsedMs: Math.round(performance.now() - started),
        mode: backendMode,
        error: msg,
      });
      addLog('error', 'api', `POST /classify failed: ${msg}`);
      addIssue('error', 'POST /classify', msg);
    } finally {
      setComparingLive(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Intro Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/30 bg-cyan-500/5 px-4 py-3 text-xs text-slate-700 dark:text-slate-200">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-500" />
          <div>
            <strong className="font-semibold text-slate-900 dark:text-white">
              Developer Script Sandbox (Safe Browser Python WASM)
            </strong>
            <p className="mt-0.5 text-slate-600 dark:text-slate-400">
              Paste or upload a new Python script (e.g. a new{' '}
              <code className="rounded bg-slate-200 px-1 py-0.5 font-mono text-[11px] dark:bg-slate-800">
                CyberChefUniversalClassifier
              </code>
              ) to test it directly on the website and compare against the live{' '}
              <code className="rounded bg-slate-200 px-1 py-0.5 font-mono text-[11px] dark:bg-slate-800">
                backend/calculator.py
              </code>{' '}
              deployed on Vercel. Errors and tracebacks stream live to the Debug Terminal below.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Python Script Editor */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-cyan-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                New Python Script (<code>calculator.py</code>)
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".py,.txt"
                className="hidden"
                onChange={handleUploadScript}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload .py
              </button>
              <button
                type="button"
                onClick={handleDownloadScript}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                Save .py
              </button>
              <button
                type="button"
                onClick={() => setCode(STARTER_PYTHON_SCRIPT)}
                title="Reset to starter template"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          <div className="p-4">
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={20}
              spellCheck={false}
              className="w-full resize-y rounded-lg border border-slate-200 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-emerald-300 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 dark:border-slate-800"
            />
          </div>
        </section>

        {/* Right: Test Payload, Run Controls & Side-by-Side Comparison */}
        <div className="flex flex-col gap-5">
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Test Input &amp; Parameters
            </h3>

            <div className="mt-3 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Ciphertext / Encoded Data
                </label>
                <textarea
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  rows={4}
                  spellCheck={false}
                  placeholder="Enter sample input to test against your new Python script..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={testKey}
                  onChange={(e) => setTestKey(e.target.value)}
                  placeholder="Key (optional)"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs dark:border-slate-800 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={testIv}
                  onChange={(e) => setTestIv(e.target.value)}
                  placeholder="IV hex (optional)"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs dark:border-slate-800 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={testNonce}
                  onChange={(e) => setTestNonce(e.target.value)}
                  placeholder="Nonce hex (optional)"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs dark:border-slate-800 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={testAad}
                  onChange={(e) => setTestAad(e.target.value)}
                  placeholder="AAD (optional)"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs dark:border-slate-800 dark:bg-slate-950"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void handleRunCustomScript()}
                  disabled={runningScript}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-cyan-500/20 transition hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50"
                >
                  {runningScript ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {pyStatus === 'loading'
                        ? 'Loading Python WASM…'
                        : 'Running Script…'}
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Run New Python Script
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleRunLiveBackend()}
                  disabled={comparingLive}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-200 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  {comparingLive ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <GitCompare className="h-3.5 w-3.5 text-cyan-500" />
                  )}
                  Compare with Live Backend
                </button>
              </div>
            </div>
          </section>

          {/* Custom Script Output */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                New Script Output (Browser Python)
              </h3>
              {scriptResult && (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                  {scriptResult.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 text-rose-400" />
                  )}
                  {scriptResult.entrypoint} · {scriptResult.elapsedMs}ms
                </span>
              )}
            </div>

            {scriptResult ? (
              <div className="mt-2.5 space-y-2">
                {scriptResult.ok ? (
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-emerald-500/30 bg-slate-950 p-3 font-mono text-xs text-emerald-300">
                    {scriptResult.output}
                  </pre>
                ) : (
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-rose-500/40 bg-rose-950/40 p-3 font-mono text-xs text-rose-300">
                    {scriptResult.error}
                  </pre>
                )}

                {scriptResult.stdout && (
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase text-slate-400">
                      stdout
                    </div>
                    <pre className="max-h-28 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-2 font-mono text-[11px] text-slate-300">
                      {scriptResult.stdout}
                    </pre>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                Click <strong>Run New Python Script</strong> to execute your script in-browser and view its output or Python traceback here.
              </p>
            )}
          </section>

          {/* Live Deployed Backend Comparison */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Live Backend Output (<code>backend/calculator.py</code>)
              </h3>
              {liveResult && (
                <span className="font-mono text-[11px] text-slate-400">
                  {liveResult.mode.toUpperCase()} · {liveResult.elapsedMs}ms
                </span>
              )}
            </div>

            {liveResult ? (
              liveResult.error ? (
                <pre className="mt-2.5 overflow-auto whitespace-pre-wrap rounded-lg border border-rose-500/40 bg-rose-950/40 p-3 font-mono text-xs text-rose-300">
                  {liveResult.error}
                </pre>
              ) : (
                <pre className="mt-2.5 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-cyan-500/30 bg-slate-950 p-3 font-mono text-xs text-cyan-300">
                  {liveResult.verdict}
                </pre>
              )
            ) : (
              <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                Click <strong>Compare with Live Backend</strong> to run the same input against the currently deployed Vercel Python API (<code>/api/classify</code>).
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
