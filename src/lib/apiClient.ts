import { getApiBaseUrl } from "./config.ts";

export interface ApiRequestOptions {
  csrfToken?: string | null;
  appCheckToken?: string | null;
  bearerToken?: string | null;
}

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function readCsrfCookie(): string | null {
  if (typeof document === "undefined") {
    return null;
  }
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("csrf_token="));
  if (!match) {
    return null;
  }
  return decodeURIComponent(match.slice("csrf_token=".length));
}

export function buildApiRequestInit(
  method: string,
  body?: unknown,
  options: ApiRequestOptions = {}
): RequestInit {
  const upperMethod = method.toUpperCase();
  const headers = new Headers();

  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (MUTATING_METHODS.has(upperMethod)) {
    headers.set("X-Requested-With", "XMLHttpRequest");
    const csrf = options.csrfToken ?? readCsrfCookie();
    if (csrf) {
      headers.set("X-CSRF-Token", csrf);
    }
  }
  if (options.appCheckToken) {
    headers.set("X-Firebase-AppCheck", options.appCheckToken);
  }
  if (options.bearerToken) {
    headers.set("Authorization", `Bearer ${options.bearerToken}`);
  }

  return {
    method: upperMethod,
    credentials: "include",
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  };
}

export async function apiFetch(
  path: string,
  method = "GET",
  body?: unknown,
  options: ApiRequestOptions = {}
): Promise<Response> {
  const base = getApiBaseUrl();
  const url = `${base}${path}`;
  return fetch(url, buildApiRequestInit(method, body, options));
}
