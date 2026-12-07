/**
 * Backend Service Entrypoint
 *
 * All frontend components and state stores MUST import `backendService` from
 * this module rather than importing `mockBackend.ts` directly.
 *
 * TO SWAP IN A REAL BACKEND API:
 *   1. Implement `BackendService` in `./realBackend.ts` (calling your HTTP API).
 *   2. Replace `new MockBackendService()` below with `new RealBackendService(API_BASE_URL)`.
 */

import { MockBackendService } from './mockBackend';
import type { BackendService } from './types';

export const backendService: BackendService = new MockBackendService();

export type {
  BackendService,
  ExecuteRecipeRequest,
  ExecuteRecipeResponse,
  MagicRequest,
  MagicResponse,
  MagicResult,
  Operation,
  OperationCategory,
  OperationParameter,
  Recipe,
  RecipeStep,
} from './types';
