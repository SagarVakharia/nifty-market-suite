import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import type { NextRequest } from "next/server";

const DEV_EPHEMERAL_SIGNING_SECRET = randomBytes(32).toString("hex");

/** Returns true when Supabase Auth environment variables are configured. */
export function isSupabaseAuthEnabled(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}

/** Trust forwarding headers only when deployment explicitly guarantees its proxy overwrites them. */
export function getClientIp(req: NextRequest): string {
  const isTrustedProxy =
    process.env.NODE_ENV !== "production" ||
    process.env.RATE_LIMIT_TRUSTED_PROXY_HEADERS === "true" ||
    process.env.VERCEL === "1";
  if (!isTrustedProxy) return "untrusted-proxy";

  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp && isIP(realIp)) return realIp;

  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const chain = forwarded.split(",").map((part) => part.trim());
    const configuredHops = Number(process.env.RATE_LIMIT_TRUSTED_PROXY_HOPS ?? 1);
    const trustedHops =
      Number.isInteger(configuredHops) && configuredHops >= 1 && configuredHops <= 10
        ? configuredHops
        : 1;
    const clientIndex = Math.max(0, chain.length - trustedHops - 1);
    const candidate = chain[clientIndex];
    if (candidate && isIP(candidate)) return candidate;
  }
  return process.env.NODE_ENV === "production" ? "unknown" : "local";
}

/** Validate a URL string is strictly HTTPS (blocks SSRF via file://, http://, or private IPs). */
export function getSafeHttpsUrl(rawUrl: string | undefined, fallbackUrl: string): string {
  const candidate = (rawUrl || "").trim();
  if (!candidate) return fallbackUrl;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") return fallbackUrl;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "[::1]" ||
      host === "0.0.0.0" ||
      host === "169.254.169.254" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe80:") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return fallbackUrl;
    }
    return parsed.toString();
  } catch {
    return fallbackUrl;
  }
}

/** Constant-time string comparison to avoid timing side-channels on secrets. */
export function safeTokenEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

import { getExpectedRequestOrigins, verifySameOrigin } from "@/lib/origin";

export { getExpectedRequestOrigins, verifySameOrigin };

/** Enforce application/json Content-Type to prevent simple-request text/plain CSRF bypasses. */
export function requireJsonContentType(req: NextRequest): boolean {
  const contentType = req.headers.get("content-type")?.toLowerCase() ?? "";
  return contentType.split(";")[0]?.trim() === "application/json";
}

function getSigningSecret(): string {
  const configured =
    process.env.TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.CRON_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Server signing secret is not configured.");
  }
  return DEV_EPHEMERAL_SIGNING_SECRET;
}

/** Sign an arbitrary UTF-8 string into `base64urlPayload.base64urlHmac`. */
export function signPayload(payload: string): string {
  const encoded = Buffer.from(payload, "utf8").toString("base64url");
  const sig = createHmac("sha256", getSigningSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

/** Verify and decode a `signPayload` token in constant time; returns null on tampering. */
export function verifySignedPayload(token: string | undefined): string | null {
  if (!token || token.length > 4096) return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0 || dotIdx !== token.lastIndexOf(".")) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = createHmac("sha256", getSigningSecret()).update(encoded).digest("base64url");
  if (!safeTokenEquals(sig, expectedSig)) return null;
  try {
    return Buffer.from(encoded, "base64url").toString("utf8");
  } catch {
    return null;
  }
}

/** Check whether request carries a valid CRON_SECRET token in Authorization or x-alert-secret. */
export function hasValidCronSecret(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const authHeader = req.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const headerToken = (req.headers.get("x-alert-secret") || "").trim();
  const provided = bearerToken || headerToken;
  return Boolean(provided && safeTokenEquals(provided, secret));
}

/**
 * Authorize privileged alert dispatch endpoints (`/api/alerts/send`, `/api/alerts/daily`).
 * - Production: strictly requires `CRON_SECRET` (`503` if unset, `401` if invalid/missing).
 * - Development: if `CRON_SECRET` is set, requires it; if unset, requires an authenticated session.
 */
export function authorizeAlertDispatch(
  req: NextRequest,
  hasAuthenticatedSession = false
):
  | { ok: true }
  | { ok: false; status: 401 | 503; error: string } {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      return {
        ok: false,
        status: 503,
        error: "Alert dispatch requires CRON_SECRET to be configured in production.",
      };
    }
    if (!hasAuthenticatedSession) {
      return {
        ok: false,
        status: 401,
        error: "Unauthorized: sign in or configure CRON_SECRET to dispatch alerts.",
      };
    }
    return { ok: true };
  }

  if (!hasValidCronSecret(req)) {
    return { ok: false, status: 401, error: "Unauthorized: invalid or missing alert secret." };
  }
  return { ok: true };
}
