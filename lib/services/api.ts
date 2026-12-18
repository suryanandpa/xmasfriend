import { ServiceError, type ServiceErrorCode } from "@/lib/types";

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: string[];
    retryAfterSeconds?: number;
  };
}

type ApiRequestInit = Omit<RequestInit, "body"> & { json?: unknown };

/**
 * Thin client for our own first-party API routes. All authorisation happens on
 * the server from HttpOnly cookies; this helper never attaches participant IDs
 * or secrets from browser storage.
 */
export async function apiRequest<T>(path: string, init?: ApiRequestInit): Promise<T> {
  const { json, headers: initialHeaders, ...rest } = init ?? {};
  const headers = new Headers(initialHeaders);
  headers.set("Accept", "application/json");
  let body: BodyInit | undefined;
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(json);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...rest,
      body,
      headers,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ServiceError(
      "SERVER_ERROR",
      "We couldn’t reach the server. Check your connection and try again.",
    );
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const apiError = (payload as ApiErrorPayload | null)?.error;
    throw new ServiceError(
      (apiError?.code as ServiceErrorCode | undefined) ?? "SERVER_ERROR",
      apiError?.message ?? "Something went wrong. Please try again in a moment.",
      apiError?.details,
      apiError?.retryAfterSeconds,
    );
  }

  return payload as T;
}
