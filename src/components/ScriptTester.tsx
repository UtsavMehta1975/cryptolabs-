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
  Save,
  FlaskConical,
  Check,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import {
  API_BASE_URL,
  mockBackendService,
  realBackendService,
} from '../services/backend';

const SCRIPT_DRAFT_KEY = 'guptlekh_custom_python_script_v5';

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

interface BuiltinTestCase {
  id: string;
  label: string;
  input: string;
  key?: string;
  expectedContains: string;
}

interface SuiteCaseResult {
  id: string;
  label: string;
  passed: boolean;
  output: string;
  error?: string;
}

const BUILTIN_SUITE: BuiltinTestCase[] = [
  {
    id: 'b64',
    label: 'Base64',
    input: 'SGVsbG8gV29ybGQh',
    expectedContains: 'Hello World!',
  },
  {
    id: 'md5',
    label: 'MD5 Hash',
    input: '5d41402abc4b2a76b9719d911017c592',
    expectedContains: 'MD5',
  },
  {
    id: 'hex',
    label: 'Hex Encoding',
    input: '48656c6c6f20576f726c6421',
    expectedContains: 'Hello World!',
  },
  {
    id: 'url',
    label: 'URL Percent',
    input: 'Hello%20MagicChef%21',
    expectedContains: 'Hello MagicChef!',
  },
  {
    id: 'vigenere',
    label: 'Vigenère + Key',
    input: 'Lxfopvefrnhr',
    key: 'lemon',
    expectedContains: 'Attackatdawn',
  },
  {
    id: 'caesar',
    label: 'Caesar Cipher',
    input: 'Khoor Zruog',
    expectedContains: 'Hello World',
  },
];

const PYODIDE_CDN = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';

const STARTER_PYTHON_SCRIPT = `import base64
import binascii
import urllib.parse
import zlib
import re


class CyberChefUniversalClassifier:
    def __init__(self):
        self.common_words = {
            "the", "and", "this", "that", "is", "cipher", "secret",
            "hello", "for", "with", "you", "meeting", "will", "take",
            "place", "at", "midnight"
        }
        self.common_bigrams = {
            "TH", "HE", "IN", "ER", "AN", "RE", "ND", "AT", "ON", "NT", "HA", "ES"
        }

    def decode(self, data: str, key: str = None) -> dict:
        """Identifies AND returns the clean decoded plaintext (supports keyed Playfair & Vigenère)."""
        verdict = self.identify(data, key)
        m = re.search(r"\\((?:Decoded|Decrypted|Sample Decryption): (.*?)(?:, Key: .*?)?\\)$", verdict)
        decoded_text = m.group(1) if m else data
        alg = verdict.split("(")[0].replace("This is ", "").strip()
        return {
            "algorithm": alg,
            "decoded": decoded_text,
            "key_used": key,
            "verdict": verdict,
        }

    def identify(self, data: str, key: str = None) -> str:
        cleaned_data = data.strip()

        # 1. Hash Identification (checked before Base64/Hex so digests aren't misread)
        hash_type = self._identify_hash(cleaned_data)
        if hash_type:
            return f"This is a Hash ({hash_type})"

        # 2. Keyed Classical Ciphers (Playfair & Vigenère) when user supplies a key
        if key and key.strip():
            cleaned_key = "".join([c for c in key if c.isalpha()])
            if cleaned_key:
                vig_dec = self._decrypt_vigenere(cleaned_data, cleaned_key)
                if self._is_playfair_candidate(cleaned_data):
                    pf_dec = self._decrypt_playfair(cleaned_data, cleaned_key)
                    if pf_dec and self._looks_like_english(pf_dec) and not self._looks_like_english(vig_dec):
                        return f"This is Playfair cipher (Decrypted: {pf_dec}, Key: {key})"

                if self._looks_like_english(vig_dec):
                    return f"This is Vigenere cipher (Decrypted: {vig_dec}, Key: {key})"

                if self._is_playfair_candidate(cleaned_data):
                    pf_dec = self._decrypt_playfair(cleaned_data, cleaned_key)
                    if pf_dec and self._bigram_score(pf_dec) > self._bigram_score(vig_dec):
                        return f"This is Playfair cipher candidate (Decrypted: {pf_dec}, Key: {key})"

                return f"This is Vigenere cipher candidate (Decrypted: {vig_dec}, Key: {key})"

        # 3. Strict Universal Base64 Detection & Decoding (rejects binary/control-byte garbage)
        if self._is_base64(cleaned_data):
            try:
                compact_b64 = re.sub(r"[\\r\\n\\s]+", "", cleaned_data)
                padded_data = compact_b64 + "=" * (-len(compact_b64) % 4)
                decoded_bytes = base64.b64decode(padded_data, validate=True)
                decoded_str = decoded_bytes.decode("utf-8")

                if decoded_str and all(c.isprintable() or c in "\\t\\n\\r" for c in decoded_str):
                    return f"This is Base64 (Decoded: {decoded_str})"
            except Exception:
                pass

        # 4. Universal Hex / Hexadecimal Detection
        if self._is_hex(cleaned_data):
            try:
                hex_clean = cleaned_data.replace(" ", "").replace("0x", "")
                decoded_hex = bytes.fromhex(hex_clean).decode("utf-8", errors="ignore")
                return f"This is Hex encoding (Decoded: {decoded_hex})"
            except Exception:
                return "This is Hex / Hexadecimal encoding"

        # 5. URL Encoding Detection
        if "%" in cleaned_data:
            decoded_url = urllib.parse.unquote(cleaned_data)
            if decoded_url != cleaned_data:
                return f"This is URL encoding (Decoded: {decoded_url})"

        # 6. Caesar Cipher Brute-Force Detection
        caesar_match = self._check_caesar(cleaned_data)
        if caesar_match:
            shift, sample_text = caesar_match
            return f"This is Caesar cipher (Shift: {shift}, Sample Decryption: {sample_text})"

        # 7. Keyless Playfair Structural Detection
        if self._is_playfair_candidate(cleaned_data, strict=True):
            return "This is likely a Playfair cipher (key required for decryption)"

        return f"Generic text or unrecognized cipher pattern: {data}"

    def _is_playfair_candidate(self, data: str, strict: bool = False) -> bool:
        letters = [c.upper() for c in data if c.isalpha()]
        if any(not (c.isalpha() or c.isspace()) for c in data):
            return False
        if len(letters) < (8 if strict else 4) or len(letters) % 2 != 0:
            return False
        if "J" in letters:
            return False
        for i in range(0, len(letters), 2):
            if letters[i] == letters[i + 1]:
                return False
        return True

    def _build_playfair_matrix(self, key: str):
        clean_key = key.upper().replace("J", "I")
        seen = []
        for ch in clean_key:
            if ch.isalpha() and ch not in seen:
                seen.append(ch)
        for ch in "ABCDEFGHIKLMNOPQRSTUVWXYZ":
            if ch not in seen:
                seen.append(ch)
        grid = [seen[i:i + 5] for i in range(0, 25, 5)]
        pos = {grid[r][c]: (r, c) for r in range(5) for c in range(5)}
        return grid, pos

    def _decrypt_playfair(self, data: str, key: str) -> str:
        letters = [c.upper().replace("J", "I") for c in data if c.isalpha()]
        if len(letters) % 2 != 0 or not letters:
            return ""
        grid, pos = self._build_playfair_matrix(key)
        out = []
        for i in range(0, len(letters), 2):
            a, b = letters[i], letters[i + 1]
            r1, c1 = pos[a]
            r2, c2 = pos[b]
            if r1 == r2:
                out.append(grid[r1][(c1 - 1) % 5])
                out.append(grid[r2][(c2 - 1) % 5])
            elif c1 == c2:
                out.append(grid[(r1 - 1) % 5][c1])
                out.append(grid[(r2 - 1) % 5][c2])
            else:
                out.append(grid[r1][c2])
                out.append(grid[r2][c1])
        return "".join(out)

    def _bigram_score(self, text: str) -> int:
        upper = "".join(c.upper() for c in text if c.isalpha())
        if len(upper) < 2:
            return 0
        return sum(1 for i in range(len(upper) - 1) if upper[i:i + 2] in self.common_bigrams)

    def _looks_like_english(self, text: str) -> bool:
        lower = text.lower()
        letters = [c for c in lower if "a" <= c <= "z"]
        if len(letters) < 4:
            return False

        # Reject random consonant-heavy gibberish (normal English is ~32-45% vowels)
        vowels = sum(1 for c in letters if c in "aeiouy")
        vowel_ratio = vowels / len(letters)
        if not (0.24 <= vowel_ratio <= 0.56):
            return False

        if " " in text.strip():
            words = set(re.findall(r"[a-z]+", lower))
            word_hits = len(words & self.common_words)
            return word_hits >= 2 or (word_hits >= 1 and self._bigram_score(text) >= 2)

        # Spaceless ciphertext (e.g. Playfair/Vigenere): ignore 2-letter substrings like "is"/"at"
        long_words = {w for w in self.common_words if len(w) >= 3}
        long_hits = sum(1 for word in long_words if word in lower)
        bigram_density = self._bigram_score(text) / max(1, len(letters) - 1)
        return (long_hits >= 2 and bigram_density >= 0.06) or (
            long_hits >= 1 and self._bigram_score(text) >= 4 and bigram_density >= 0.08
        )

    def _is_base64(self, data: str) -> bool:
        if len(data) < 4:
            return False
        cleaned = data.replace("\\n", "").replace("\\r", "").replace(" ", "")
        return bool(re.match(r"^[A-Za-z0-9+/]+={0,2}$", cleaned)) and len(cleaned) % 4 == 0

    def _is_hex(self, data: str) -> bool:
        cleaned = data.replace(" ", "").replace("0x", "")
        if len(cleaned) < 2 or len(cleaned) % 2 != 0:
            return False
        return bool(re.match(r"^[0-9a-fA-F]+$", cleaned))

    def _identify_hash(self, data: str) -> str:
        cleaned = data.lower().strip()
        if not re.match(r"^[0-9a-f]+$", cleaned):
            return None
        length = len(cleaned)
        if length == 32:
            return "MD5"
        elif length == 40:
            return "SHA-1"
        elif length == 64:
            return "SHA-256"
        elif length == 128:
            return "SHA-512"
        return None

    def _decrypt_vigenere(self, data: str, key: str) -> str:
        decoded = []
        key = key.lower()
        key_length = len(key)
        key_index = 0
        for char in data:
            if char.isalpha():
                shift = ord(key[key_index % key_length]) - ord("a")
                if char.isupper():
                    dec_char = chr((ord(char) - ord("A") - shift) % 26 + ord("A"))
                else:
                    dec_char = chr((ord(char) - ord("a") - shift) % 26 + ord("a"))
                decoded.append(dec_char)
                key_index += 1
            else:
                decoded.append(char)
        return "".join(decoded)

    def _check_caesar(self, data: str):
        for shift in range(1, 26):
            sample = []
            for char in data:
                if char.isalpha():
                    base = ord("A") if char.isupper() else ord("a")
                    sample.append(chr((ord(char) - base - shift) % 26 + base))
                else:
                    sample.append(char)
            text = "".join(sample)
            if self._looks_like_english(text):
                return shift, text
        return None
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
        if hasattr(_inst, "decode") and callable(_inst.decode):
            _out = _call_smart(_inst.decode)
            _result["entrypoint"] = "CyberChefUniversalClassifier().decode(...)"
            _result["output"] = json.dumps(_out, indent=2) if isinstance(_out, (dict, list)) else str(_out)
        else:
            _out = _call_smart(_inst.identify)
            _result["entrypoint"] = "CyberChefUniversalClassifier().identify(...)"
            _result["output"] = "" if _out is None else str(_out)
        _result["ok"] = True
    elif "decode" in _ns and callable(_ns["decode"]):
        _out = _call_smart(_ns["decode"])
        _result["entrypoint"] = "decode(...)"
        _result["output"] = json.dumps(_out, indent=2) if isinstance(_out, (dict, list)) else str(_out)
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

function loadSavedScript(): string {
  try {
    const saved = localStorage.getItem(SCRIPT_DRAFT_KEY);
    return saved && saved.trim() ? saved : STARTER_PYTHON_SCRIPT;
  } catch {
    return STARTER_PYTHON_SCRIPT;
  }
}

export const ScriptTester: React.FC = () => {
  const backendMode = useStore((s) => s.backendMode);
  const addLog = useStore((s) => s.addLog);
  const addIssue = useStore((s) => s.addIssue);
  const addToast = useStore((s) => s.addToast);

  const [code, setCode] = useState<string>(loadSavedScript);
  const [savedFlash, setSavedFlash] = useState(false);
  const [testInput, setTestInput] = useState(
    'SGVsbG8gZnJvbSBHdXB0TEVLSCE='
  );
  const [testKey, setTestKey] = useState('');
  const [testIv, setTestIv] = useState('');
  const [testNonce, setTestNonce] = useState('');
  const [testAad, setTestAad] = useState('');

  const [runningScript, setRunningScript] = useState(false);
  const [runningSuite, setRunningSuite] = useState(false);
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
  const [suiteResults, setSuiteResults] = useState<SuiteCaseResult[] | null>(
    null
  );

  const [comparingLive, setComparingLive] = useState(false);
  const [liveResult, setLiveResult] = useState<{
    verdict: string;
    elapsedMs: number;
    mode: 'mock' | 'real';
    error?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(SCRIPT_DRAFT_KEY, code);
      setSavedFlash(true);
      addLog('info', 'script', `Saved Python script draft to browser storage (${code.length} chars).`);
      addToast('success', 'Script draft saved locally.');
      setTimeout(() => setSavedFlash(false), 1800);
    } catch {
      addToast('error', 'Could not save script draft to localStorage.');
    }
  };

  const handleUploadScript = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setCode(content);
      addLog(
        'info',
        'script',
        `Loaded Python file "${file.name}" (${content.length} chars) into Rune Script Lab.`
      );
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

  const executePythonOnce = async (
    pyodide: PyodideInstance,
    userCode: string,
    payload: { input: string; key: string; iv: string; nonce: string; aad: string }
  ) => {
    pyodide.globals.set('_USER_CODE', userCode);
    pyodide.globals.set('_TEST_INPUT', payload.input);
    pyodide.globals.set('_TEST_KEY', payload.key);
    pyodide.globals.set('_TEST_IV', payload.iv);
    pyodide.globals.set('_TEST_NONCE', payload.nonce);
    pyodide.globals.set('_TEST_AAD', payload.aad);

    const rawJson = String(await pyodide.runPythonAsync(PYTHON_RUNNER_HARNESS));
    return JSON.parse(rawJson) as {
      ok: boolean;
      output: string;
      stdout: string;
      stderr: string;
      error: string;
      entrypoint: string;
    };
  };

  const ensurePyodide = async (): Promise<PyodideInstance> => {
    if (pyStatus !== 'ready') {
      setPyStatus('loading');
      addLog('info', 'script', 'Loading Python WASM runtime (Pyodide) in browser…');
    }
    const py = await loadPyodideRuntime();
    setPyStatus('ready');
    return py;
  };

  const handleRunCustomScript = async () => {
    setRunningScript(true);
    const started = performance.now();

    try {
      const pyodide = await ensurePyodide();
      const parsed = await executePythonOnce(pyodide, code, {
        input: testInput,
        key: testKey,
        iv: testIv,
        nonce: testNonce,
        aad: testAad,
      });

      const elapsedMs = Math.round(performance.now() - started);
      setScriptResult({ ...parsed, elapsedMs });

      if (parsed.ok) {
        addLog(
          'res',
          'script',
          `Executed custom Python via ${parsed.entrypoint}`,
          parsed.output + (parsed.stdout ? `\n[stdout]\n${parsed.stdout}` : ''),
          elapsedMs
        );
      } else {
        addLog(
          'error',
          'script',
          'Custom Python script raised an exception',
          parsed.error,
          elapsedMs
        );
        addIssue(
          'error',
          'Rune Script Lab (Python)',
          'Custom script execution failed',
          parsed.error
        );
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
      addIssue('error', 'Rune Script Lab Runtime', msg);
    } finally {
      setRunningScript(false);
    }
  };

  const handleRunTestSuite = async () => {
    setRunningSuite(true);
    const started = performance.now();
    addLog('req', 'script', `Running ${BUILTIN_SUITE.length}-case verification suite against custom Python script…`);

    try {
      const pyodide = await ensurePyodide();
      const results: SuiteCaseResult[] = [];

      for (const tc of BUILTIN_SUITE) {
        const res = await executePythonOnce(pyodide, code, {
          input: tc.input,
          key: tc.key ?? '',
          iv: '',
          nonce: '',
          aad: '',
        });
        const passed =
          res.ok &&
          res.output.toLowerCase().includes(tc.expectedContains.toLowerCase());
        results.push({
          id: tc.id,
          label: tc.label,
          passed,
          output: res.ok ? res.output : '',
          error: res.ok ? undefined : res.error,
        });
      }

      const elapsedMs = Math.round(performance.now() - started);
      const passCount = results.filter((r) => r.passed).length;
      setSuiteResults(results);

      addLog(
        passCount === results.length ? 'res' : 'warn',
        'script',
        `Test suite completed: ${passCount}/${results.length} passed`,
        results
          .map(
            (r) =>
              `${r.passed ? '✓' : '✗'} ${r.label}: ${r.error ? r.error.split('\n').slice(-2).join(' ') : r.output}`
          )
          .join('\n'),
        elapsedMs
      );

      if (passCount < results.length) {
        addIssue(
          'warning',
          'Rune Script Test Suite',
          `${results.length - passCount} of ${results.length} test case(s) failed on your custom Python script.`
        );
      } else {
        addToast('success', `All ${results.length}/${results.length} script tests passed!`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      pyodidePromise = null;
      setPyStatus('idle');
      addLog('error', 'script', `Suite runner failed: ${msg}`);
      addIssue('error', 'Rune Script Test Suite', msg);
    } finally {
      setRunningSuite(false);
    }
  };

  const handleRunLiveBackend = async () => {
    setComparingLive(true);
    const svc = backendMode === 'real' ? realBackendService : mockBackendService;
    const started = performance.now();
    addLog(
      'req',
      backendMode === 'real' ? 'api' : 'mock',
      `POST ${backendMode === 'real' ? `${API_BASE_URL}/classify` : 'mock://classify'} (Script Lab comparison)`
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

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleRunCustomScript();
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      handleSaveDraft();
    }
  };

  return (
    <div className="space-y-5">
      {/* Intro Banner */}
      <div className="arcane-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-stone-700 dark:text-emerald-100">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <div>
            <strong className="font-arcane text-xs font-bold tracking-wider text-stone-900 dark:text-amber-300">
              ARCANE PYTHON RUNE SANDBOX (IN-BROWSER WASM)
            </strong>
            <p className="mt-0.5 font-mono text-[11px] text-stone-600 dark:text-slate-300">
              Paste or upload any Python script, click{' '}
              <strong className="text-emerald-600 dark:text-emerald-300">
                ▶ Execute Script
              </strong>{' '}
              (or <kbd className="rounded border border-amber-500/40 px-1">Ctrl/⌘+Enter</kbd>), or run the built-in{' '}
              <strong className="text-amber-600 dark:text-amber-300">
                6-Case Test Suite
              </strong>{' '}
              directly right below the editor.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Python Script Editor + Bottom Execute / Save / Test Bar */}
        <section className="arcane-panel flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-600/20 px-4 py-3 dark:border-amber-500/20">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-emerald-500" />
              <h2 className="font-arcane text-sm font-bold tracking-wider text-stone-900 dark:text-amber-200">
                NEW RUNE SCRIPT (<code>calculator.py</code>)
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
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 font-mono text-xs font-medium text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload .py
              </button>
              <button
                type="button"
                onClick={() => {
                  setCode(STARTER_PYTHON_SCRIPT);
                  addToast('info', 'Reset editor to starter template.');
                }}
                title="Reset to starter template"
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-stone-100 px-2.5 py-1.5 font-mono text-xs font-medium text-stone-700 hover:bg-stone-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          <div className="p-4 pb-3">
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={handleEditorKeyDown}
              rows={19}
              spellCheck={false}
              className="w-full resize-y rounded-xl border border-amber-700/25 bg-[#05040a] p-3.5 font-mono text-xs leading-relaxed text-emerald-300 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 dark:border-emerald-500/25"
            />
          </div>

          {/* Dedicated Action Bar directly under the Script Editor */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-b-2xl border-t border-amber-600/20 bg-stone-100/80 px-4 py-3 dark:border-amber-500/20 dark:bg-[#080612]/90">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleRunCustomScript()}
                disabled={runningScript || runningSuite}
                className="spell-cast-btn animate-shimmer-flow inline-flex items-center gap-2 rounded-xl border border-amber-300/60 px-4 py-2 font-arcane text-xs font-extrabold tracking-wider text-white shadow-[0_0_16px_rgba(16,185,129,0.3)] transition hover:scale-[1.02] disabled:opacity-50"
              >
                {runningScript ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {pyStatus === 'loading' ? 'Loading Python…' : 'Executing…'}
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    Execute Script
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleRunTestSuite()}
                disabled={runningSuite || runningScript}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3.5 py-2 font-mono text-xs font-bold text-amber-800 transition hover:bg-amber-500/25 disabled:opacity-50 dark:text-amber-300"
              >
                {runningSuite ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FlaskConical className="h-3.5 w-3.5" />
                )}
                Test Suite (6)
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveDraft}
                title="Save script to browser storage (Ctrl/⌘ + S)"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-mono text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
              >
                {savedFlash ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Saved
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    Save
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadScript}
                title="Download as calculator.py"
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-xs font-semibold text-stone-700 transition hover:border-amber-400 dark:border-slate-700 dark:bg-[#110e20] dark:text-slate-200 dark:hover:text-amber-300"
              >
                <Download className="h-3.5 w-3.5" />
                .py
              </button>
            </div>
          </div>
        </section>

        {/* Right: Test Payload, Output, Suite Results & Live Backend Comparison */}
        <div className="flex flex-col gap-5">
          <section className="arcane-panel p-4">
            <h3 className="font-arcane text-sm font-bold tracking-wider text-stone-900 dark:text-amber-200">
              TEST INSCRIPTION &amp; SIGILS
            </h3>

            <div className="mt-3 space-y-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] font-medium text-stone-500 dark:text-amber-300/75">
                  Ciphertext / Encoded Data
                </label>
                <textarea
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  rows={3}
                  spellCheck={false}
                  placeholder="Enter sample input to test against your new Python script..."
                  className="w-full rounded-lg border border-amber-700/25 bg-stone-50 p-2.5 font-mono text-xs text-stone-900 focus:border-emerald-500 focus:outline-none dark:border-emerald-500/25 dark:bg-[#05040a] dark:text-emerald-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={testKey}
                  onChange={(e) => setTestKey(e.target.value)}
                  placeholder="Key (optional)"
                  className="rounded-lg border border-amber-700/25 bg-stone-50 px-2.5 py-1.5 font-mono text-xs dark:border-emerald-500/25 dark:bg-[#05040a] dark:text-emerald-200"
                />
                <input
                  type="text"
                  value={testIv}
                  onChange={(e) => setTestIv(e.target.value)}
                  placeholder="IV hex (optional)"
                  className="rounded-lg border border-amber-700/25 bg-stone-50 px-2.5 py-1.5 font-mono text-xs dark:border-emerald-500/25 dark:bg-[#05040a] dark:text-emerald-200"
                />
                <input
                  type="text"
                  value={testNonce}
                  onChange={(e) => setTestNonce(e.target.value)}
                  placeholder="Nonce hex (optional)"
                  className="rounded-lg border border-amber-700/25 bg-stone-50 px-2.5 py-1.5 font-mono text-xs dark:border-emerald-500/25 dark:bg-[#05040a] dark:text-emerald-200"
                />
                <input
                  type="text"
                  value={testAad}
                  onChange={(e) => setTestAad(e.target.value)}
                  placeholder="AAD (optional)"
                  className="rounded-lg border border-amber-700/25 bg-stone-50 px-2.5 py-1.5 font-mono text-xs dark:border-emerald-500/25 dark:bg-[#05040a] dark:text-emerald-200"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleRunLiveBackend()}
                  disabled={comparingLive}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 font-mono text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 disabled:opacity-50 dark:text-emerald-300"
                >
                  {comparingLive ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <GitCompare className="h-3.5 w-3.5" />
                  )}
                  Compare with Live Backend (/api/classify)
                </button>
              </div>
            </div>
          </section>

          {/* Custom Script Output */}
          <section className="arcane-panel p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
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
                  <pre className="max-h-44 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-emerald-500/35 bg-[#05040a] p-3 font-mono text-xs text-emerald-300">
                    {scriptResult.output}
                  </pre>
                ) : (
                  <pre className="max-h-44 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-rose-500/45 bg-rose-950/40 p-3 font-mono text-xs text-rose-300">
                    {scriptResult.error}
                  </pre>
                )}

                {scriptResult.stdout && (
                  <div>
                    <div className="mb-1 font-mono text-[10px] font-semibold uppercase text-slate-400">
                      stdout
                    </div>
                    <pre className="max-h-24 overflow-auto whitespace-pre-wrap rounded-lg bg-[#05040a] p-2 font-mono text-[11px] text-slate-300">
                      {scriptResult.stdout}
                    </pre>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-2.5 font-mono text-xs text-stone-500 dark:text-slate-400">
                Click <strong>Execute Script</strong> below the editor (or press{' '}
                <code>Ctrl/⌘+Enter</code>) to test your script immediately.
              </p>
            )}
          </section>

          {/* 6-Case Test Suite Results Matrix */}
          {suiteResults && (
            <section className="arcane-panel p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Built-in 6-Case Test Suite
                </h3>
                <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  {suiteResults.filter((r) => r.passed).length}/
                  {suiteResults.length} PASSED
                </span>
              </div>

              <div className="space-y-1.5 font-mono text-xs">
                {suiteResults.map((r) => (
                  <div
                    key={r.id}
                    className={`rounded-lg border px-2.5 py-2 ${
                      r.passed
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                        : 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">
                        {r.passed ? '✓' : '✗'} {r.label}
                      </span>
                      <span className="text-[10px] uppercase opacity-80">
                        {r.passed ? 'PASS' : 'FAIL'}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-[11px] opacity-85">
                      {r.error ? r.error : r.output}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Live Deployed Backend Comparison */}
          <section className="arcane-panel p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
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
                <pre className="mt-2.5 max-h-36 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-amber-500/35 bg-[#05040a] p-3 font-mono text-xs text-amber-200">
                  {liveResult.verdict}
                </pre>
              )
            ) : (
              <p className="mt-2.5 font-mono text-xs text-stone-500 dark:text-slate-400">
                Click <strong>Compare with Live Backend</strong> to run the exact same input against the deployed Vercel Python API.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
