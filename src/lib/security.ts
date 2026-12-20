import { timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import type { NextRequest } from "next/server";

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

/** Validate a URL string is strictly HTTPS (blocks SSRF via file://, http://, or invalid URLs). */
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
      host === "169.254.169.254" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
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

/**
 * Authorize privileged alert dispatch endpoints (`/api/alerts/send`, `/api/alerts/daily`).
 * - Requires `CRON_SECRET` in production so unauthenticated users cannot spam alert bots.
 * - Accepts `Authorization: Bearer <CRON_SECRET>` or `x-alert-secret: <CRON_SECRET>`.
 */
export function authorizeAlertDispatch(req: NextRequest):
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
    return { ok: true };
  }

  const authHeader = req.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const headerToken = (req.headers.get("x-alert-secret") || "").trim();
  const provided = bearerToken || headerToken;

  if (!provided || !safeTokenEquals(provided, secret)) {
    return { ok: false, status: 401, error: "Unauthorized: invalid or missing alert secret." };
  }
  return { ok: true };
}
