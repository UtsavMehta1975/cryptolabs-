import { create } from 'zustand';
import {
  API_BASE_URL,
  ApiRequestError,
  mockBackendService,
  realBackendService,
  type BackendHealth,
  type BackendService,
  type CryptoParams,
  type MagicResult,
  type Operation,
  type Recipe,
  type RecipeStep,
} from '../services/backend';

const STORAGE_KEY = 'magicchef_state_v1';

export type ThemeMode = 'dark' | 'light';
export type AppTab = 'workbench' | 'script-tester';
export type LogLevel = 'info' | 'req' | 'res' | 'warn' | 'error';

export interface AppSettings {
  theme: ThemeMode;
  dismissMockBanner: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface DebugLogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  source: string;
  message: string;
  details?: string;
  durationMs?: number;
}

export interface ProjectIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  source: string;
  message: string;
  details?: string;
  timestamp: string;
}

interface PersistedState {
  input: string;
  recentInputs: string[];
  depth: number;
  settings: AppSettings;
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  dismissMockBanner: false,
};

function nowTime(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        input: '',
        recentInputs: [],
        depth: 3,
        settings: { ...DEFAULT_SETTINGS },
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      input: typeof parsed.input === 'string' ? parsed.input : '',
      recentInputs: Array.isArray(parsed.recentInputs)
        ? parsed.recentInputs
            .filter((x): x is string => typeof x === 'string')
            .slice(0, 8)
        : [],
      depth:
        typeof parsed.depth === 'number' && parsed.depth >= 1 && parsed.depth <= 5
          ? parsed.depth
          : 3,
      settings: {
        theme: parsed.settings?.theme === 'light' ? 'light' : 'dark',
        dismissMockBanner: Boolean(parsed.settings?.dismissMockBanner),
      },
    };
  } catch {
    return {
      input: '',
      recentInputs: [],
      depth: 3,
      settings: { ...DEFAULT_SETTINGS },
    };
  }
}

function savePersistedState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

interface MagicChefStore {
  // Core state slices
  activeTab: AppTab;
  input: string;
  cryptoParams: Required<CryptoParams>;
  recentInputs: string[];
  depth: number;
  intensive: boolean;
  results: MagicResult[];
  classifierVerdict: string | null;
  hasRunMagic: boolean;
  lastMagicMeta: { detectedEncoding: string; elapsedMs: number } | null;
  loading: boolean;
  executingRecipe: boolean;
  selectedRecipe: Recipe | null;
  workspaceOutput: string;
  operations: Operation[];
  manualRecipe: RecipeStep[];
  settings: AppSettings;
  toasts: ToastMessage[];

  // Backend & Live Debug Terminal state
  backendMode: 'mock' | 'real';
  health: BackendHealth | null;
  checkingHealth: boolean;
  terminalOpen: boolean;
  logs: DebugLogEntry[];
  issues: ProjectIssue[];

  // Actions
  setActiveTab: (tab: AppTab) => void;
  setInput: (input: string) => void;
  setCryptoParam: (field: keyof CryptoParams, value: string) => void;
  clearCryptoParams: () => void;
  clearInput: () => void;
  setDepth: (depth: number) => void;
  setIntensive: (intensive: boolean) => void;
  initBackend: () => Promise<void>;
  checkBackendHealth: () => Promise<void>;
  setBackendMode: (mode: 'mock' | 'real') => Promise<void>;
  loadOperations: () => Promise<void>;
  runMagic: () => Promise<void>;
  runDirectDecode: () => Promise<void>;
  applyRecipe: (recipe: Recipe) => Promise<void>;
  clearWorkspace: () => void;

  // Manual recipe builder actions
  addManualStep: (operation: Operation) => void;
  removeManualStep: (index: number) => void;
  clearManualRecipe: () => void;
  runManualRecipe: () => Promise<void>;

  // Settings & storage actions
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  dismissMockBanner: () => void;
  restoreMockBanner: () => void;
  clearLocalStorage: () => void;

  // Debug Terminal & Issues actions
  setTerminalOpen: (open: boolean) => void;
  toggleTerminal: () => void;
  addLog: (
    level: LogLevel,
    source: string,
    message: string,
    details?: string,
    durationMs?: number
  ) => void;
  clearLogs: () => void;
  addIssue: (
    severity: ProjectIssue['severity'],
    source: string,
    message: string,
    details?: string
  ) => void;
  clearIssues: () => void;

  // Toast notifications
  addToast: (type: ToastMessage['type'], message: string) => void;
  removeToast: (id: string) => void;
}

const initial = loadPersistedState();

function persistSnapshot(get: () => MagicChefStore): void {
  const s = get();
  savePersistedState({
    input: s.input,
    recentInputs: s.recentInputs,
    depth: s.depth,
    settings: s.settings,
  });
}

function getActiveService(mode: 'mock' | 'real'): BackendService {
  return mode === 'real' ? realBackendService : mockBackendService;
}

export const useStore = create<MagicChefStore>((set, get) => ({
  activeTab: 'workbench',
  input: initial.input,
  cryptoParams: { key: '', iv: '', nonce: '', aad: '' },
  recentInputs: initial.recentInputs,
  depth: initial.depth,
  intensive: false,
  results: [],
  classifierVerdict: null,
  hasRunMagic: false,
  lastMagicMeta: null,
  loading: false,
  executingRecipe: false,
  selectedRecipe: null,
  workspaceOutput: '',
  operations: [],
  manualRecipe: [],
  settings: initial.settings,
  toasts: [],

  backendMode: 'real',
  health: null,
  checkingHealth: false,
  terminalOpen: true,
  logs: [
    {
      id: makeId('log'),
      timestamp: nowTime(),
      level: 'info',
      source: 'system',
      message: `गुप्तLEKH Console initialized. Probing Python backend at ${API_BASE_URL}...`,
    },
  ],
  issues: [],

  setActiveTab: (activeTab) => set({ activeTab }),

  setInput: (input) => {
    set({ input });
    persistSnapshot(get);
  },

  setCryptoParam: (field, value) => {
    set((state) => ({
      cryptoParams: { ...state.cryptoParams, [field]: value },
    }));
  },

  clearCryptoParams: () => {
    set({ cryptoParams: { key: '', iv: '', nonce: '', aad: '' } });
  },

  clearInput: () => {
    set({
      input: '',
      results: [],
      classifierVerdict: null,
      hasRunMagic: false,
      lastMagicMeta: null,
    });
    persistSnapshot(get);
  },

  setDepth: (depth) => {
    const clamped = Math.max(1, Math.min(5, Math.round(depth)));
    set({ depth: clamped });
    persistSnapshot(get);
  },

  setIntensive: (intensive) => {
    if (get().backendMode === 'mock') return;
    set({ intensive });
  },

  initBackend: async () => {
    await get().checkBackendHealth();
    await get().loadOperations();
  },

  checkBackendHealth: async () => {
    const started = performance.now();
    set({ checkingHealth: true });
    get().addLog('req', 'api', `GET ${API_BASE_URL}/health`);

    try {
      const health = await realBackendService.checkHealth();
      const elapsed = Math.round(performance.now() - started);

      // Sync backend-reported warnings/issues into the Issues panel
      const backendIssues: ProjectIssue[] = (health.issues ?? []).map((iss) => ({
        id: makeId('iss'),
        severity: iss.severity,
        source: iss.source,
        message: iss.message,
        details: iss.details,
        timestamp: nowTime(),
      }));

      set({
        backendMode: 'real',
        health,
        checkingHealth: false,
        issues: backendIssues,
      });

      const libSummary = Object.entries(health.libraries ?? {})
        .map(([k, v]) => `${k}:${v ? 'ok' : 'missing'}`)
        .join(', ');

      get().addLog(
        'res',
        'api',
        `200 OK — Connected to ${health.service} (${health.runtime})`,
        `Calculator: ${health.calculatorFile} | Libs: ${libSummary}`,
        elapsed
      );
    } catch (err) {
      const elapsed = Math.round(performance.now() - started);
      const errMsg = err instanceof Error ? err.message : String(err);
      const tb = err instanceof ApiRequestError ? err.traceback : undefined;

      get().addLog(
        'error',
        'api',
        `Backend unreachable at ${API_BASE_URL}/health — falling back to local browser mock.`,
        tb ? `${errMsg}\n${tb}` : errMsg,
        elapsed
      );

      const fallbackHealth = await mockBackendService.checkHealth();
      set({
        backendMode: 'mock',
        intensive: false,
        health: {
          ...fallbackHealth,
          endpoint: `${API_BASE_URL}/health`,
        },
        checkingHealth: false,
        issues: [
          {
            id: makeId('iss'),
            severity: 'error',
            source: 'Vercel / Python API',
            message: `Could not reach ${API_BASE_URL}/health. Fell back to local browser mock.`,
            details: tb ? `${errMsg}\n${tb}` : `${errMsg}\nTip: Locally run "python3 backend/dev_server.py", or deploy to Vercel to activate /api/*.`,
            timestamp: nowTime(),
          },
        ],
      });
    }
  },

  setBackendMode: async (mode) => {
    if (mode === 'real') {
      await get().checkBackendHealth();
      await get().loadOperations();
      return;
    }
    const mockHealth = await mockBackendService.checkHealth();
    set({
      backendMode: 'mock',
      intensive: false,
      health: mockHealth,
    });
    get().addLog('warn', 'system', 'Switched manually to local browser mock backend.');
    await get().loadOperations();
  },

  loadOperations: async () => {
    const mode = get().backendMode;
    const svc = getActiveService(mode);
    const started = performance.now();
    get().addLog(
      'req',
      mode === 'real' ? 'api' : 'mock',
      `GET ${mode === 'real' ? `${API_BASE_URL}/operations` : 'mock://operations'}`
    );

    try {
      const operations = await svc.getOperations();
      const elapsed = Math.round(performance.now() - started);
      set({ operations });
      get().addLog(
        'res',
        mode === 'real' ? 'api' : 'mock',
        `Loaded ${operations.length} operations`,
        undefined,
        elapsed
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load operations.';
      const tb = err instanceof ApiRequestError ? err.traceback : undefined;
      get().addLog('error', 'api', `GET /operations failed: ${msg}`, tb);
      get().addIssue('error', 'GET /operations', msg, tb);
      get().addToast('error', msg);
    }
  },

  runMagic: async () => {
    const { input, depth, intensive, recentInputs, cryptoParams, backendMode } = get();
    if (!input.trim()) {
      get().addToast('info', 'Paste or load some encoded input first.');
      return;
    }

    const svc = getActiveService(backendMode);
    const started = performance.now();
    set({ loading: true });

    const payload = {
      input,
      depth,
      intensive,
      ...(cryptoParams.key.trim() ? { key: cryptoParams.key.trim() } : {}),
      ...(cryptoParams.iv.trim() ? { iv: cryptoParams.iv.trim() } : {}),
      ...(cryptoParams.nonce.trim() ? { nonce: cryptoParams.nonce.trim() } : {}),
      ...(cryptoParams.aad.trim() ? { aad: cryptoParams.aad.trim() } : {}),
    };

    get().addLog(
      'req',
      backendMode === 'real' ? 'api' : 'mock',
      `POST ${backendMode === 'real' ? `${API_BASE_URL}/magic` : 'mock://magic'} (depth=${depth}, intensive=${intensive}, len=${input.length})`
    );

    try {
      const response = await svc.runMagic(payload);
      const elapsed = Math.round(performance.now() - started);

      const trimmed = input.trim();
      const updatedRecents = [
        trimmed,
        ...recentInputs.filter((item) => item !== trimmed),
      ].slice(0, 8);

      set({
        results: response.results,
        classifierVerdict: response.classifierVerdict ?? null,
        hasRunMagic: true,
        lastMagicMeta: {
          detectedEncoding: response.detectedEncoding,
          elapsedMs: response.elapsedMs,
        },
        recentInputs: updatedRecents,
        loading: false,
      });
      persistSnapshot(get);

      get().addLog(
        'res',
        backendMode === 'real' ? 'api' : 'mock',
        `Magic returned ${response.results.length} candidate(s) — detected: ${response.detectedEncoding}`,
        response.classifierVerdict
          ? `Classifier verdict: ${response.classifierVerdict}`
          : undefined,
        elapsed
      );

      if (response.results.length === 0) {
        get().addToast('info', 'Magic found no high-confidence decoding chains.');
      }
    } catch (err) {
      set({ loading: false });
      const msg = err instanceof Error ? err.message : 'Magic analysis failed.';
      const tb = err instanceof ApiRequestError ? err.traceback : undefined;
      get().addLog('error', 'api', `POST /magic failed: ${msg}`, tb);
      get().addIssue('error', 'POST /magic', msg, tb);
      get().addToast('error', msg);
    }
  },

  runDirectDecode: async () => {
    const { input, depth, recentInputs, cryptoParams, backendMode } = get();
    if (!input.trim()) {
      get().addToast('info', 'Paste or load some encoded input first.');
      return;
    }

    const svc = getActiveService(backendMode);
    const started = performance.now();
    set({ executingRecipe: true });

    const payload = {
      input,
      depth,
      ...(cryptoParams.key.trim() ? { key: cryptoParams.key.trim() } : {}),
      ...(cryptoParams.iv.trim() ? { iv: cryptoParams.iv.trim() } : {}),
      ...(cryptoParams.nonce.trim() ? { nonce: cryptoParams.nonce.trim() } : {}),
      ...(cryptoParams.aad.trim() ? { aad: cryptoParams.aad.trim() } : {}),
    };

    get().addLog(
      'req',
      backendMode === 'real' ? 'api' : 'mock',
      `POST ${backendMode === 'real' ? `${API_BASE_URL}/decode` : 'mock://decode'} (depth=${depth}, key=${cryptoParams.key.trim() ? 'yes' : 'no'})`
    );

    try {
      const res = await svc.decode(payload);
      const elapsed = Math.round(performance.now() - started);

      const trimmed = input.trim();
      const updatedRecents = [
        trimmed,
        ...recentInputs.filter((item) => item !== trimmed),
      ].slice(0, 8);

      const steps =
        res.steps && res.steps.length > 0
          ? res.steps.map((name) => ({
              operationId: 'universal_decode',
              operationName: name,
            }))
          : [
              {
                operationId: 'universal_decode',
                operationName: res.algorithm || 'Auto-Decode',
              },
            ];

      set({
        selectedRecipe: {
          id: `decode_${Date.now()}`,
          steps,
        },
        workspaceOutput: res.identified_only ? res.summary : res.decoded,
        classifierVerdict: res.summary,
        recentInputs: updatedRecents,
        executingRecipe: false,
      });
      persistSnapshot(get);

      get().addLog(
        'res',
        backendMode === 'real' ? 'api' : 'mock',
        `Decoded [${res.algorithm}] (${res.confidence}%) → ${res.decoded.length} chars`,
        res.summary,
        elapsed
      );

      if (res.key_required) {
        get().addToast('info', `${res.algorithm} detected — enter Key in Secret Sigils to decrypt.`);
      } else {
        get().addToast('success', `Decoded via ${res.algorithm} (${res.confidence}%).`);
      }
    } catch (err) {
      set({ executingRecipe: false });
      const msg = err instanceof Error ? err.message : 'Direct decode failed.';
      const tb = err instanceof ApiRequestError ? err.traceback : undefined;
      get().addLog('error', 'api', `POST /decode failed: ${msg}`, tb);
      get().addIssue('error', 'POST /decode', msg, tb);
      get().addToast('error', msg);
    }
  },

  applyRecipe: async (recipe) => {
    const { input, cryptoParams, backendMode } = get();
    if (!input.trim()) {
      get().addToast('info', 'Input is empty.');
      return;
    }

    const svc = getActiveService(backendMode);
    const started = performance.now();
    const chainLabel = recipe.steps.map((s) => s.operationName).join(' → ');
    set({ executingRecipe: true });

    get().addLog(
      'req',
      backendMode === 'real' ? 'api' : 'mock',
      `POST ${backendMode === 'real' ? `${API_BASE_URL}/execute` : 'mock://execute'} [${chainLabel}]`
    );

    try {
      const output = await svc.executeRecipe(input, recipe, cryptoParams);
      const elapsed = Math.round(performance.now() - started);
      set({
        selectedRecipe: recipe,
        workspaceOutput: output,
        executingRecipe: false,
      });
      get().addLog(
        'res',
        backendMode === 'real' ? 'api' : 'mock',
        `Executed [${chainLabel}] → ${output.length} chars`,
        undefined,
        elapsed
      );
      get().addToast('success', 'Recipe applied to Workspace.');
    } catch (err) {
      set({ executingRecipe: false });
      const msg = err instanceof Error ? err.message : 'Failed to execute recipe.';
      const tb = err instanceof ApiRequestError ? err.traceback : undefined;
      get().addLog('error', 'api', `POST /execute failed: ${msg}`, tb);
      get().addIssue('error', 'POST /execute', msg, tb);
      get().addToast('error', msg);
    }
  },

  clearWorkspace: () => {
    set({ selectedRecipe: null, workspaceOutput: '' });
  },

  addManualStep: (operation) => {
    const defaultArgs: Record<string, string | number | boolean> = {};
    if (operation.parameters) {
      for (const param of operation.parameters) {
        defaultArgs[param.id] = param.defaultValue;
      }
    }
    const step: RecipeStep = {
      operationId: operation.id,
      operationName: operation.name,
      ...(Object.keys(defaultArgs).length > 0 ? { args: defaultArgs } : {}),
    };
    set((state) => ({
      manualRecipe: [...state.manualRecipe, step],
    }));
  },

  removeManualStep: (index) => {
    set((state) => ({
      manualRecipe: state.manualRecipe.filter((_, i) => i !== index),
    }));
  },

  clearManualRecipe: () => {
    set({ manualRecipe: [] });
  },

  runManualRecipe: async () => {
    const { manualRecipe } = get();
    if (manualRecipe.length === 0) {
      get().addToast('info', 'Add at least one operation to the manual recipe.');
      return;
    }
    const recipe: Recipe = {
      id: `manual_${Date.now()}`,
      steps: manualRecipe,
    };
    await get().applyRecipe(recipe);
  },

  setTheme: (theme) => {
    set((state) => ({
      settings: { ...state.settings, theme },
    }));
    persistSnapshot(get);
  },

  toggleTheme: () => {
    const nextTheme: ThemeMode =
      get().settings.theme === 'dark' ? 'light' : 'dark';
    get().setTheme(nextTheme);
  },

  dismissMockBanner: () => {
    set((state) => ({
      settings: { ...state.settings, dismissMockBanner: true },
    }));
    persistSnapshot(get);
  },

  restoreMockBanner: () => {
    set((state) => ({
      settings: { ...state.settings, dismissMockBanner: false },
    }));
    persistSnapshot(get);
  },

  clearLocalStorage: () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    set({
      input: '',
      recentInputs: [],
      depth: 3,
      results: [],
      classifierVerdict: null,
      hasRunMagic: false,
      lastMagicMeta: null,
      selectedRecipe: null,
      workspaceOutput: '',
      settings: { ...DEFAULT_SETTINGS },
    });
    get().addToast('success', 'Cleared saved inputs and preferences.');
  },

  setTerminalOpen: (terminalOpen) => set({ terminalOpen }),

  toggleTerminal: () => set((s) => ({ terminalOpen: !s.terminalOpen })),

  addLog: (level, source, message, details, durationMs) => {
    const entry: DebugLogEntry = {
      id: makeId('log'),
      timestamp: nowTime(),
      level,
      source,
      message,
      details,
      durationMs,
    };
    set((state) => ({
      logs: [...state.logs.slice(-199), entry],
    }));
  },

  clearLogs: () => set({ logs: [] }),

  addIssue: (severity, source, message, details) => {
    const issue: ProjectIssue = {
      id: makeId('iss'),
      severity,
      source,
      message,
      details,
      timestamp: nowTime(),
    };
    set((state) => ({
      issues: [issue, ...state.issues.slice(0, 49)],
    }));
  },

  clearIssues: () => set({ issues: [] }),

  addToast: (type, message) => {
    const id = makeId('toast');
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { id, type, message }],
    }));
    setTimeout(() => {
      get().removeToast(id);
    }, 4000);
  },

  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },
}));
