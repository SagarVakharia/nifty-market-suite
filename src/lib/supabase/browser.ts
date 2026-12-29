"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { AuthError, SupabaseClient, User } from "@supabase/supabase-js";

interface AuthCacheEntry {
  user: User | null;
  error: AuthError | null;
  expiresAt: number;
}

const globalForSupabase = globalThis as typeof globalThis & {
  __niftySupabaseClient?: SupabaseClient;
  __niftyAuthUserCache?: AuthCacheEntry;
  __niftyAuthUserInFlight?: Promise<{ user: User | null; error: AuthError | null }>;
};

export function createSupabaseBrowserClient(): SupabaseClient {
  if (globalForSupabase.__niftySupabaseClient) {
    return globalForSupabase.__niftySupabaseClient;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Supabase browser configuration is missing.");
  }
  const client = createBrowserClient(url, anonKey);
  globalForSupabase.__niftySupabaseClient = client;
  return client;
}

export function invalidateCachedAuthUser() {
  globalForSupabase.__niftyAuthUserCache = undefined;
  globalForSupabase.__niftyAuthUserInFlight = undefined;
}

/**
 * Coalesces concurrent `supabase.auth.getUser()` calls across components and
 * caches the verified user for 30s so React StrictMode & multi-component mounts
 * never fire burst `/auth/v1/user` network requests.
 */
export async function getCachedBrowserUser(options?: {
  force?: boolean;
  ttlMs?: number;
}): Promise<{ user: User | null; error: AuthError | null }> {
  const ttlMs = options?.ttlMs ?? 30_000;
  const force = options?.force === true;
  const now = Date.now();

  if (!force && globalForSupabase.__niftyAuthUserCache) {
    if (globalForSupabase.__niftyAuthUserCache.expiresAt > now) {
      return {
        user: globalForSupabase.__niftyAuthUserCache.user,
        error: globalForSupabase.__niftyAuthUserCache.error,
      };
    }
  }

  if (!force && globalForSupabase.__niftyAuthUserInFlight) {
    return globalForSupabase.__niftyAuthUserInFlight;
  }

  const supabase = createSupabaseBrowserClient();
  const promise = supabase.auth
    .getUser()
    .then(({ data, error }) => {
      const result = {
        user: data.user ?? null,
        error: error ?? null,
      };
      if (!error || error.name === "AuthSessionMissingError") {
        globalForSupabase.__niftyAuthUserCache = {
          user: result.user,
          error: result.error,
          expiresAt: Date.now() + ttlMs,
        };
      }
      return result;
    })
    .finally(() => {
      globalForSupabase.__niftyAuthUserInFlight = undefined;
    });

  globalForSupabase.__niftyAuthUserInFlight = promise;
  return promise;
}
