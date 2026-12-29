import type { NextRequest } from "next/server";

/**
 * Compute valid same-origin URL(s) for an incoming NextRequest.
 * Edge-runtime safe (zero Node.js built-in imports).
 */
export function getExpectedRequestOrigins(req: NextRequest): Set<string> {
  const origins = new Set<string>([req.nextUrl.origin]);
  try {
    origins.add(new URL(req.url).origin);
  } catch {
    // ignore invalid req.url
  }
  const rawHost = (req.headers.get("host") || "").trim().toLowerCase();
  if (/^[a-z0-9.-]+(:\d{1,5})?$/.test(rawHost)) {
    const proto =
      process.env.VERCEL === "1" && req.headers.get("x-forwarded-proto") === "https"
        ? "https:"
        : req.nextUrl.protocol;
    origins.add(`${proto}//${rawHost}`);
  }
  return origins;
}

/** Enforce exact same-origin for browser state-changing requests (blocks cross-origin CSRF). */
export function verifySameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin")?.trim();
  if (!origin) return false;
  try {
    const parsedOrigin = new URL(origin).origin;
    return getExpectedRequestOrigins(req).has(parsedOrigin);
  } catch {
    return false;
  }
}
