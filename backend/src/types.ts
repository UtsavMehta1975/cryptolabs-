/**
 * Shared API types for the MagicChef backend.
 * Matches the frontend contract in `../src/services/backend/types.ts`.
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

export interface MagicRequest {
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
  elapsedMs: number;
  backendMode: 'real';
}

export interface ExecuteRecipeRequest {
  input: string;
  recipe: Recipe;
}

export interface ExecuteRecipeResponse {
  output: string;
  elapsedMs: number;
}
