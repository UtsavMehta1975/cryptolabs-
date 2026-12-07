/**
 * Real HTTP Backend Service implementation.
 *
 * Activated automatically when `VITE_API_BASE_URL` is configured in `.env`
 * or in Vercel Environment Variables (e.g. `http://localhost:4000/api` or
 * `https://your-backend-host.com/api`).
 */

import type {
  BackendService,
  ExecuteRecipeResponse,
  MagicRequest,
  MagicResponse,
  Operation,
  Recipe,
} from './types';

export class RealBackendService implements BackendService {
  public readonly mode = 'real' as const;
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  private async requestJson<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      ...init,
    });

    if (!res.ok) {
      let detail = `${res.status} ${res.statusText}`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body?.error) detail = body.error;
      } catch {
        // Ignore non-JSON error bodies
      }
      throw new Error(`Backend API error (${path}): ${detail}`);
    }

    return (await res.json()) as T;
  }

  async getOperations(): Promise<Operation[]> {
    return this.requestJson<Operation[]>('/operations');
  }

  async runMagic(request: MagicRequest): Promise<MagicResponse> {
    return this.requestJson<MagicResponse>('/magic', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  async executeRecipe(input: string, recipe: Recipe): Promise<string> {
    const data = await this.requestJson<ExecuteRecipeResponse>('/execute', {
      method: 'POST',
      body: JSON.stringify({ input, recipe }),
    });
    return data.output;
  }
}
