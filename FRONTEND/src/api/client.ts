/**
 * Shared HTTP API client for LEXI BLOOM web frontend and mounted BLOOM_* modules.
 */

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

const TOKEN_STORAGE_KEY = "lexi_bloom_access_token";

export interface BackendErrorPayload {
  error_code?: string;
  message?: string;
  correlation_id?: string | null;
  details?: Record<string, unknown> | null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly errorCode: string;
  readonly correlationId: string | null;
  readonly details: Record<string, unknown> | null;

  constructor(
    message: string,
    status: number,
    errorCode = "API_ERROR",
    correlationId: string | null = null,
    details: Record<string, unknown> | null = null
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errorCode = errorCode;
    this.correlationId = correlationId;
    this.details = details;
  }
}

let unauthorizedListener: (() => void) | null = null;

export function setUnauthorizedListener(fn: (() => void) | null): void {
  unauthorizedListener = fn;
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  let payload: BackendErrorPayload = {};
  try {
    payload = (await res.json()) as BackendErrorPayload;
  } catch {
    // Non-JSON response fallback
  }
  const message =
    payload.message || `Request failed with status ${res.status}.`;
  return new ApiError(
    message,
    res.status,
    payload.error_code || `HTTP_${res.status}`,
    payload.correlation_id ?? null,
    payload.details ?? null
  );
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const url = path.startsWith("http")
    ? path
    : `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;

  const res = await fetch(url, {
    ...init,
    headers,
  });

  if (!res.ok) {
    const err = await parseErrorResponse(res);
    if (res.status === 401 && unauthorizedListener) {
      unauthorizedListener();
    }
    throw err;
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}
