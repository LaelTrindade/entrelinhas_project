export const SESSION_EXPIRED_EVENT = 'entrelinhas:session-expired';

export class ApiError extends Error {
  readonly status: number;
  readonly fields?: Record<string, string[]>;

  constructor(message: string, status: number, fields?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  requireAuth?: boolean;
  timeoutMs?: number;
}

async function readResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const fallback = [502, 503, 504].includes(response.status)
      ? 'O serviço está temporariamente indisponível. Tente novamente em instantes.'
      : 'Não foi possível concluir a solicitação. Tente novamente.';
    throw new ApiError(
      typeof payload?.error === 'string' ? payload.error : fallback,
      response.status,
      payload?.fields,
    );
  }
  if (payload === null) {
    throw new ApiError('O servidor retornou uma resposta inesperada. Tente novamente.', response.status);
  }
  return payload as T;
}

export async function apiRequest<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = 'GET', body, requireAuth = true } = options;
  const timeout = AbortSignal.timeout(options.timeoutMs ?? 15000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const headers: Record<string, string> = { Accept: 'application/json' };
  try {
    if (method !== 'GET') {
      // Django rotates this token after login. Fetching it for each mutation also
      // handles another tab signing in without storing credentials in JavaScript.
      const csrfResponse = await fetch('/api/auth/csrf', { credentials: 'same-origin', signal });
      const { csrfToken } = await readResponse<{ csrfToken: string }>(csrfResponse);
      headers['X-CSRFToken'] = csrfToken;
    }
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
    if (response.status === 401 && requireAuth) {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    return await readResponse<T>(response);
  } catch (error) {
    if (error instanceof ApiError || (error instanceof DOMException && error.name === 'AbortError')) throw error;
    throw new ApiError('Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.', 0);
  }
}

export function apiErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível concluir a operação. Tente novamente.';
  const details = Object.values(error.fields ?? {}).flat().filter(Boolean);
  return details.length ? [...new Set(details)].join(' ') : error.message;
}
