export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown
  ) {
    super(`HTTP_${status}`);
  }
}

const DEFAULT_TIMEOUT_MS = 10000;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
}

/** Rejects anything that is not HTTPS: tokens and task data never travel in clear text. */
export function assertHttps(url: string): void {
  if (!/^https:\/\//i.test(url)) throw new Error('INSECURE_URL');
}

/** JSON fetch with HTTPS enforcement, timeout and typed errors. */
export async function requestJson<T>(url: string, options: RequestOptions = {}): Promise<T> {
  assertHttps(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: options.method ?? 'GET',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...options.headers },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });
    const text = await response.text();
    const data: unknown = text ? JSON.parse(text) : null;
    if (!response.ok) throw new ApiError(response.status, data);
    return data as T;
  } catch (error) {
    if (error instanceof ApiError || (error instanceof Error && error.message === 'INSECURE_URL')) throw error;
    throw new Error(controller.signal.aborted ? 'TIMEOUT' : 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
}
