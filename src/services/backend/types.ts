/**
 * Shared types for the MagicChef backend service layer.
 *
 * All request/response models are intentionally JSON-serializable so the
 * local mock backend can be swapped for a real HTTP API with zero changes
 * to React components or Zustand store consumers.
 */

export type OperationCategory =
  | 'Encoding'
  | 'Compression'
  | 'Cipher'
  | 'Data Format'
  | 'Analysis';

export type OperationParamType = 'string' | 'number' | 'boolean' | 'select';

export interface OperationParameter {
  id: string;
  name: string;
  type: OperationParamType;
  defaultValue: string | number | boolean;
  description?: string;
  options?: string[];
}

export interface Operation {
  id: string;
  name: string;
  description: string;
  category: OperationCategory;
  parameters?: OperationParameter[];
  /** Indicates whether this operation is a candidate in Magic auto-detection */
  supportsMagic?: boolean;
  /** Marks operations that are currently stubbed in the mock backend */
  isStub?: boolean;
}

export interface RecipeStep {
  operationId: string;
  operationName: string;
  args?: Record<string, string | number | boolean>;
}

export interface Recipe {
  id: string;
  steps: RecipeStep[];
}

export interface MagicRequest {
  input: string;
  depth: number;
  intensive: boolean;
}

export interface MagicResult {
  rank: number;
  recipe: Recipe;
  /** Confidence score normalized to 0–100 */
  confidence: number;
  /** Truncated preview of the decoded output (up to 200 chars) */
  preview: string;
  /** Full decoded text output */
  fullOutput: string;
  /** Heuristic metrics used to score the result */
  metrics: {
    isValidUtf8: boolean;
    printableRatio: number;
    entropy: number;
  };
}

export interface MagicResponse {
  results: MagicResult[];
  detectedEncoding: string;
  elapsedMs: number;
  backendMode: 'mock' | 'real';
}

export interface ExecuteRecipeRequest {
  input: string;
  recipe: Recipe;
}

export interface ExecuteRecipeResponse {
  output: string;
  elapsedMs: number;
}

/**
 * Contract for the backend service.
 *
 * To integrate a real server, implement this interface using `fetch` / axios
 * against your HTTP endpoints (e.g., GET /operations, POST /magic, POST /execute)
 * and export that implementation in `src/services/backend/index.ts`.
 */
export interface BackendService {
  readonly mode: 'mock' | 'real';
  getOperations(): Promise<Operation[]>;
  runMagic(request: MagicRequest): Promise<MagicResponse>;
  executeRecipe(input: string, recipe: Recipe): Promise<string>;
}
