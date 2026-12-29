import { getSafeHttpsUrl } from "@/lib/security";

interface MemoryEntry<T> {
  value: T;
  fetchedAt: number;
  expiresAt: number;
}

const memoryCache = new Map<string, MemoryEntry<unknown>>();
const inFlightLoads = new Map<string, Promise<unknown>>();

function getRedisConfig(): { url: string; token: string } | null {
  const rawUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!rawUrl || !token) return null;
  const safeUrl = getSafeHttpsUrl(rawUrl, "");
  if (!safeUrl) return null;
  return { url: safeUrl.replace(/\/+$/, ""), token };
}

export function isRedisCacheConfigured(): boolean {
  return Boolean(getRedisConfig());
}

async function redisGet<T>(key: string): Promise<T | null> {
  const cfg = getRedisConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.url}/get/${encodeURIComponent(key)}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${cfg.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: unknown };
    if (typeof data.result !== "string" || !data.result) return null;
    return JSON.parse(data.result) as T;
  } catch {
    return null;
  }
}

async function redisSet<T>(key: string, value: T, ttlSec: number): Promise<void> {
  const cfg = getRedisConfig();
  if (!cfg) return;
  try {
    const ex = Math.max(1, Math.floor(ttlSec));
    await fetch(`${cfg.url}/set/${encodeURIComponent(key)}?EX=${ex}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "text/plain; charset=utf-8",
      },
      body: JSON.stringify(value),
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
  } catch {
    // non-fatal if Redis is temporarily unavailable
  }
}

/**
 * Two-tier shared cache (in-memory L1 + optional Upstash Redis REST L2)
 * with concurrent in-flight coalescing and refresh cooldown protection.
 */
export async function getCachedValue<T>(
  key: string,
  ttlSec: number,
  loader: () => Promise<T>,
  options?: { forceRefresh?: boolean; minRefreshSec?: number }
): Promise<T> {
  const now = Date.now();
  const forceRefresh = options?.forceRefresh === true;
  const minRefreshMs = Math.max(0, (options?.minRefreshSec ?? 5) * 1000);
  const ttlMs = Math.max(1000, ttlSec * 1000);

  const cached = memoryCache.get(key) as MemoryEntry<T> | undefined;
  if (cached) {
    if (!forceRefresh && cached.expiresAt > now) {
      return cached.value;
    }
    if (forceRefresh && now - cached.fetchedAt < minRefreshMs) {
      return cached.value;
    }
  }

  const pending = inFlightLoads.get(key) as Promise<T> | undefined;
  if (pending) return pending;

  const task = (async (): Promise<T> => {
    if (!forceRefresh) {
      const fromRedis = await redisGet<T>(key);
      if (fromRedis !== null) {
        const doneAt = Date.now();
        if (memoryCache.size > 250) memoryCache.clear();
        memoryCache.set(key, { value: fromRedis, fetchedAt: doneAt, expiresAt: doneAt + ttlMs });
        return fromRedis;
      }
    }

    const fresh = await loader();
    const doneAt = Date.now();
    if (memoryCache.size > 250) memoryCache.clear();
    memoryCache.set(key, { value: fresh, fetchedAt: doneAt, expiresAt: doneAt + ttlMs });
    void redisSet(key, fresh, ttlSec);
    return fresh;
  })().finally(() => {
    inFlightLoads.delete(key);
  });

  inFlightLoads.set(key, task);
  return task;
}
