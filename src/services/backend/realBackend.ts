/**
 * Real HTTP Backend Service implementation targeting Vercel Python API (`/api/*`)
 * or any external `VITE_API_BASE_URL`.
 */

import type {
  BackendHealth,
  BackendService,
  ClassifyRequest,
  ClassifyResponse,
  CryptoParams,
  DecodeRequest,
  DecodeResponse,
  ExecuteRecipeResponse,
  MagicRequest,
  MagicResponse,
  Operation,
  Recipe,
} from './types';

export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly endpoint: string;
  public readonly traceback?: string;

  constructor(
    message: string,
    status: number,
    endpoint: string,
    traceback?: string
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.endpoint = endpoint;
    this.traceback = traceback;
  }
}

export class RealBackendService implements BackendService {
  public readonly mode = 'real' as const;
  public readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  private async requestJson<T>(path: string, init?: RequestInit): Promise<T> {
    const endpoint = `${this.baseUrl}${path}`;
    const res = await fetch(endpoint, {
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      ...init,
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const textPreview = (await res.text()).slice(0, 180);
      throw new ApiRequestError(
        `Non-JSON response (${res.status}) from ${endpoint}: ${textPreview || 'empty body'}`,
        res.status,
        endpoint
      );
    }

    const body = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      const errMsg =
        typeof body.error === 'string'
          ? body.error
          : `${res.status} ${res.statusText}`;
      const tb = typeof body.traceback === 'string' ? body.traceback : undefined;
      throw new ApiRequestError(errMsg, res.status, endpoint, tb);
    }

    return body as unknown as T;
  }

  async checkHealth(): Promise<BackendHealth> {
    const data = await this.requestJson<BackendHealth>('/health');
    return {
      ...data,
      endpoint: `${this.baseUrl}/health`,
      checkedAt: new Date().toISOString(),
    };
  }

  async getOperations(): Promise<Operation[]> {
    return this.requestJson<Operation[]>('/operations');
  }

  async classify(request: ClassifyRequest): Promise<ClassifyResponse> {
    return this.requestJson<ClassifyResponse>('/classify', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  async decode(request: DecodeRequest): Promise<DecodeResponse> {
    return this.requestJson<DecodeResponse>('/decode', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  async runMagic(request: MagicRequest): Promise<MagicResponse> {
    return this.requestJson<MagicResponse>('/magic', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  async executeRecipe(
    input: string,
    recipe: Recipe,
    cryptoParams?: CryptoParams
  ): Promise<string> {
    const data = await this.requestJson<ExecuteRecipeResponse>('/execute', {
      method: 'POST',
      body: JSON.stringify({
        input,
        recipe,
        ...(cryptoParams ?? {}),
      }),
    });
    return data.output;
  }
}
