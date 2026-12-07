/**
 * Shared types for the MagicChef backend service layer.
 * All payloads are JSON-serializable for seamless Vercel Python API / local mock switching.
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
  supportsMagic?: boolean;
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

export interface CryptoParams {
  key?: string;
  iv?: string;
  nonce?: string;
  aad?: string;
}

export interface MagicRequest extends CryptoParams {
  input: string;
  depth: number;
  intensive: boolean;
}

export interface MagicResult {
  rank: number;
  recipe: Recipe;
  confidence: number;
  preview: string;
  fullOutput: string;
  metrics: {
    isValidUtf8: boolean;
    printableRatio: number;
    entropy: number;
  };
}

export interface MagicResponse {
  results: MagicResult[];
  detectedEncoding: string;
  classifierVerdict?: string;
  elapsedMs: number;
  backendMode: 'mock' | 'real';
}

export interface ClassifyRequest extends CryptoParams {
  input: string;
}

export interface ClassifyResponse {
  verdict: string;
  decoded?: string;
  algorithm?: string;
  steps?: string[];
  confidence?: number;
  elapsedMs: number;
  backendMode: 'mock' | 'real';
}

export interface DecodeRequest extends CryptoParams {
  input: string;
  depth?: number;
}

export interface DecodeResponse {
  decoded: string;
  algorithm: string;
  steps: string[];
  confidence: number;
  key_used: string | null;
  key_required: boolean;
  identified_only: boolean;
  summary: string;
  alternatives?: Array<{
    algorithm?: string;
    steps?: string[];
    decoded: string;
    confidence: number;
  }>;
  elapsedMs: number;
  backendMode: 'mock' | 'real';
}

export interface ExecuteRecipeRequest extends CryptoParams {
  input: string;
  recipe: Recipe;
}

export interface ExecuteRecipeResponse {
  output: string;
  elapsedMs: number;
}

export interface BackendIssue {
  severity: 'error' | 'warning' | 'info';
  source: string;
  message: string;
  details?: string;
}

export interface BackendHealth {
  status: 'ok' | 'degraded' | 'offline';
  service: string;
  backendMode: 'mock' | 'real';
  runtime: string;
  calculatorFile: string;
  libraries: Record<string, boolean>;
  issues: BackendIssue[];
  endpoint?: string;
  checkedAt?: string;
}

export interface BackendService {
  readonly mode: 'mock' | 'real';
  checkHealth(): Promise<BackendHealth>;
  getOperations(): Promise<Operation[]>;
  classify(request: ClassifyRequest): Promise<ClassifyResponse>;
  decode(request: DecodeRequest): Promise<DecodeResponse>;
  runMagic(request: MagicRequest): Promise<MagicResponse>;
  executeRecipe(
    input: string,
    recipe: Recipe,
    cryptoParams?: CryptoParams
  ): Promise<string>;
}
