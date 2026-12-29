import { createHmac } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

interface LocalBucket {
  startedAt: number;
  count: number;
}

interface AuthBackoff {
  failures: number;
  blockedUntil: number;
}

interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
}

const localBuckets = new Map<string, LocalBucket>();
const localAuthFailures = new Map<string, AuthBackoff>();
let warnedAboutLocalFallback = false;

function isProduction() {
  return process.env.NODE_ENV === "production";
}

function hasPersistentRateLimitConfig() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function warnAboutLocalFallback() {
  if (warnedAboutLocalFallback) return;
  console.warn("[Rate limiting] Using process-local limits because Supabase server credentials are not configured.");
  warnedAboutLocalFallback = true;
}

function hashKey(key: string) {
  const secret =
    process.env.RATE_LIMIT_SECRET?.trim() ??
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ??
    process.env.TOKEN_ENCRYPTION_KEY?.trim() ??
    process.env.CRON_SECRET?.trim() ??
    "local-development-rate-limit";
  return createHmac("sha256", secret).update(key).digest("hex");
}

function pruneExpiredLocalEntries(now: number) {
  if (localBuckets.size > 500) {
    for (const [k, v] of localBuckets.entries()) {
      if (now - v.startedAt >= 86_400_000) localBuckets.delete(k);
    }
  }
  if (localAuthFailures.size > 500) {
    for (const [k, v] of localAuthFailures.entries()) {
      if (v.blockedUntil <= now) localAuthFailures.delete(k);
    }
  }
}

function checkLocalRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  pruneExpiredLocalEntries(now);
  const bucket = localBuckets.get(key);
  if (!bucket || now - bucket.startedAt >= windowMs) {
    localBuckets.set(key, { startedAt: now, count: 1 });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (bucket.count >= limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - bucket.startedAt)) / 1000)),
    };
  }
  bucket.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function getLocalAuthBackoff(key: string): number {
  const retryAfter = Math.ceil(((localAuthFailures.get(key)?.blockedUntil ?? 0) - Date.now()) / 1000);
  return Math.max(0, retryAfter);
}

function recordLocalAuthAttempt(key: string, succeeded: boolean) {
  if (succeeded) {
    localAuthFailures.delete(key);
    return;
  }
  const previous = localAuthFailures.get(key)?.failures ?? 0;
  const failures = Math.min(previous + 1, 6);
  const delaySeconds = Math.min(30, 2 ** Math.min(failures, 5));
  localAuthFailures.set(key, {
    failures,
    blockedUntil: Date.now() + delaySeconds * 1000,
  });
}

export async function checkRateLimit(
  key: string,
  rpm: number,
  windowMs = 60_000
): Promise<RateLimitResult> {
  const safeLimit = Number.isFinite(rpm) && rpm >= 1 ? Math.min(100_000, Math.floor(rpm)) : 1;
  if (!Number.isFinite(windowMs) || windowMs < 1 || windowMs > 86_400_000) {
    throw new RangeError("Rate-limit window must be between 1 ms and 24 hours.");
  }

  const keyHash = hashKey(key);
  if (!hasPersistentRateLimitConfig()) {
    if (isProduction()) throw new Error("Persistent rate-limit storage is not configured.");
    warnAboutLocalFallback();
    return checkLocalRateLimit(keyHash, safeLimit, windowMs);
  }

  const { data, error } = await createSupabaseAdminClient().rpc("consume_api_rate_limit", {
    p_key_hash: keyHash,
    p_limit: safeLimit,
    p_window_seconds: Math.ceil(windowMs / 1000),
  });
  if (error) {
    console.error("[Rate limit enforcement failed]", error.code ?? "unknown", error.message);
    throw new Error("Unable to enforce API rate limits.");
  }
  const result = Array.isArray(data) ? data[0] : null;
  if (
    !result ||
    typeof result.allowed !== "boolean" ||
    typeof result.retry_after_seconds !== "number"
  ) {
    throw new Error("Rate-limit service returned an invalid response.");
  }
  return { allowed: result.allowed, retryAfterSec: result.retry_after_seconds };
}

export async function getAuthLoginRetryAfter(email: string): Promise<number> {
  const accountHash = hashKey(`auth-login:${email.trim().toLowerCase()}`);
  if (!hasPersistentRateLimitConfig()) {
    if (isProduction()) throw new Error("Persistent authentication rate-limit storage is not configured.");
    warnAboutLocalFallback();
    return getLocalAuthBackoff(accountHash);
  }

  const { data, error } = await createSupabaseAdminClient().rpc("get_auth_login_backoff", {
    p_account_hash: accountHash,
  });
  if (error) {
    console.error("[Authentication backoff check failed]", error.code ?? "unknown", error.message);
    throw new Error("Unable to enforce authentication backoff.");
  }
  if (typeof data !== "number" || !Number.isFinite(data)) {
    throw new Error("Authentication backoff service returned an invalid response.");
  }
  return Math.max(0, data);
}

export async function recordAuthLoginAttempt(email: string, succeeded: boolean): Promise<void> {
  const accountHash = hashKey(`auth-login:${email.trim().toLowerCase()}`);
  if (!hasPersistentRateLimitConfig()) {
    if (isProduction()) throw new Error("Persistent authentication rate-limit storage is not configured.");
    warnAboutLocalFallback();
    recordLocalAuthAttempt(accountHash, succeeded);
    return;
  }

  const { error } = await createSupabaseAdminClient().rpc("record_auth_login_attempt", {
    p_account_hash: accountHash,
    p_succeeded: succeeded,
  });
  if (error) {
    console.error("[Authentication attempt record failed]", error.code ?? "unknown", error.message);
    throw new Error("Unable to record authentication attempt.");
  }
}
