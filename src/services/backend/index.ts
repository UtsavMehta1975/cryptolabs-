/**
 * Backend Service Entrypoint
 *
 * Automatically connects to the Vercel Python serverless backend (`/api/*`)
 * or `VITE_API_BASE_URL` when reachable, and falls back gracefully to the
 * local browser `MockBackendService` if the API server is offline.
 */

import { MockBackendService } from './mockBackend';
import { RealBackendService } from './realBackend';
import type { BackendService } from './types';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || '/api';

export const realBackendService = new RealBackendService(API_BASE_URL);
export const mockBackendService = new MockBackendService();

// Default singleton exported for backward compatibility
export const backendService: BackendService = realBackendService;

export { ApiRequestError } from './realBackend';

export type {
  BackendHealth,
  BackendIssue,
  BackendService,
  ClassifyRequest,
  ClassifyResponse,
  CryptoParams,
  DecodeRequest,
  DecodeResponse,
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
