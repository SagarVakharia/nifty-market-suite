"use client";

interface ClientCacheEntry {
  expiresAt: number;
  data: unknown;
}

const globalForClientCache = globalThis as typeof globalThis & {
  __niftyClientResponseCache?: Map<string, ClientCacheEntry>;
  __niftyClientInFlight?: Map<string, Promise<unknown>>;
};

const clientResponseCache =
  globalForClientCache.__niftyClientResponseCache ?? new Map<string, ClientCacheEntry>();
const clientInFlight =
  globalForClientCache.__niftyClientInFlight ?? new Map<string, Promise<unknown>>();

globalForClientCache.__niftyClientResponseCache = clientResponseCache;
globalForClientCache.__niftyClientInFlight = clientInFlight;

export class ClientFetchError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ClientFetchError";
    this.status = status;
  }
}

/**
 * Deduplicates concurrent in-flight GET fetches and caches recent JSON responses
 * across tab navigations (e.g. Portfolio <-> Sectors, Global <-> BTST) and React StrictMode.
 */
export async function cachedJsonFetch<T>(
  baseUrl: string,
  options?: {
    ttlMs?: number;
    force?: boolean;
    cacheKey?: string;
  }
): Promise<T> {
  const ttlMs = options?.ttlMs ?? 25_000;
  const force = options?.force === true;
  const key = options?.cacheKey ?? baseUrl;
  const now = Date.now();

  if (!force) {
    const cached = clientResponseCache.get(key);
    if (cached && cached.expiresAt > now) {
      return cached.data as T;
    }
  }

  const requestKey = force ? `${key}::force` : key;
  const existing = clientInFlight.get(requestKey);
  if (existing) return existing as Promise<T>;

  const fetchUrl = force
    ? `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}refresh=1`
    : baseUrl;

  const promise = (async (): Promise<T> => {
    const res = await fetch(fetchUrl, { cache: "no-store" });
    const data: unknown = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        data && typeof data === "object" && "error" in data && typeof (data as { error?: unknown }).error === "string"
          ? (data as { error: string }).error
          : `Request failed (${res.status})`;
      throw new ClientFetchError(msg, res.status);
    }
    if (clientResponseCache.size > 100) clientResponseCache.clear();
    clientResponseCache.set(key, { data, expiresAt: Date.now() + ttlMs });
    return data as T;
  })().finally(() => {
    clientInFlight.delete(requestKey);
  });

  clientInFlight.set(requestKey, promise);
  return promise;
}

export function invalidateClientApiCache(prefix?: string) {
  if (!prefix) {
    clientResponseCache.clear();
    return;
  }
  for (const key of clientResponseCache.keys()) {
    if (key.startsWith(prefix)) clientResponseCache.delete(key);
  }
}

/**
 * Runs periodic polling only while the browser tab is visible,
 * preventing wasteful background API requests when hidden.
 */
export function startVisibilityAwareInterval(
  callback: () => void,
  intervalMs: number
): () => void {
  const id = setInterval(() => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      return;
    }
    callback();
  }, intervalMs);
  return () => clearInterval(id);
}
