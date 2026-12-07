/**
 * Backend Service Entrypoint
 *
 * All frontend components and state stores MUST import `backendService` from
 * this module rather than importing `mockBackend.ts` or `realBackend.ts` directly.
 *
 * AUTOMATIC SWITCH:
 * - Set `VITE_API_BASE_URL` (e.g., `http://localhost:4000/api`) in `.env` or
 *   Vercel Environment Variables to use the real `backend/` HTTP API.
 * - Leave `VITE_API_BASE_URL` unset to run with the local browser mock backend.
 */

import { MockBackendService } from './mockBackend';
import { RealBackendService } from './realBackend';
import type { BackendService } from './types';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

export const backendService: BackendService = apiBaseUrl
  ? new RealBackendService(apiBaseUrl)
  : new MockBackendService();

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
