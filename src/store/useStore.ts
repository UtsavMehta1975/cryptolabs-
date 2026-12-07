import { create } from 'zustand';
import {
  backendService,
  type MagicResult,
  type Operation,
  type Recipe,
  type RecipeStep,
} from '../services/backend';

const STORAGE_KEY = 'magicchef_state_v1';

export type ThemeMode = 'dark' | 'light';

export interface AppSettings {
  theme: ThemeMode;
  dismissMockBanner: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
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
        ? parsed.recentInputs.filter((x): x is string => typeof x === 'string').slice(0, 8)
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
  input: string;
  recentInputs: string[];
  depth: number;
  intensive: boolean;
  results: MagicResult[];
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
  backendMode: 'mock' | 'real';

  // Actions
  setInput: (input: string) => void;
  clearInput: () => void;
  setDepth: (depth: number) => void;
  setIntensive: (intensive: boolean) => void;
  loadOperations: () => Promise<void>;
  runMagic: () => Promise<void>;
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

export const useStore = create<MagicChefStore>((set, get) => ({
  input: initial.input,
  recentInputs: initial.recentInputs,
  depth: initial.depth,
  intensive: false,
  results: [],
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
  backendMode: backendService.mode,

  setInput: (input) => {
    set({ input });
    persistSnapshot(get);
  },

  clearInput: () => {
    set({
      input: '',
      results: [],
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
    // Intensive mode is disabled in mock backend mode
    if (get().backendMode === 'mock') return;
    set({ intensive });
  },

  loadOperations: async () => {
    try {
      const operations = await backendService.getOperations();
      set({ operations });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load operations.';
      get().addToast('error', msg);
    }
  },

  runMagic: async () => {
    const { input, depth, intensive, recentInputs } = get();
    if (!input.trim()) {
      get().addToast('info', 'Paste or load some encoded input first.');
      return;
    }

    set({ loading: true });

    try {
      const response = await backendService.runMagic({
        input,
        depth,
        intensive,
      });

      const trimmed = input.trim();
      const updatedRecents = [
        trimmed,
        ...recentInputs.filter((item) => item !== trimmed),
      ].slice(0, 8);

      set({
        results: response.results,
        hasRunMagic: true,
        lastMagicMeta: {
          detectedEncoding: response.detectedEncoding,
          elapsedMs: response.elapsedMs,
        },
        recentInputs: updatedRecents,
        loading: false,
      });
      persistSnapshot(get);

      if (response.results.length === 0) {
        get().addToast('info', 'Magic found no high-confidence decoding chains.');
      }
    } catch (err) {
      set({ loading: false });
      const msg = err instanceof Error ? err.message : 'Magic analysis failed.';
      get().addToast('error', msg);
    }
  },

  applyRecipe: async (recipe) => {
    const { input } = get();
    if (!input.trim()) {
      get().addToast('info', 'Input is empty.');
      return;
    }

    set({ executingRecipe: true });
    try {
      const output = await backendService.executeRecipe(input, recipe);
      set({
        selectedRecipe: recipe,
        workspaceOutput: output,
        executingRecipe: false,
      });
      get().addToast('success', 'Recipe applied to Workspace.');
    } catch (err) {
      set({ executingRecipe: false });
      const msg = err instanceof Error ? err.message : 'Failed to execute recipe.';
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
      hasRunMagic: false,
      lastMagicMeta: null,
      selectedRecipe: null,
      workspaceOutput: '',
      settings: { ...DEFAULT_SETTINGS },
    });
    get().addToast('success', 'Cleared saved inputs and preferences.');
  },

  addToast: (type, message) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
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
