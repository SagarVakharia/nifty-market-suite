import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/brokerServer";
import { checkRateLimit } from "@/lib/rateLimit";
import { getClientIp, getSafeHttpsUrl, isSupabaseAuthEnabled } from "@/lib/security";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(req: NextRequest) {
  if (isSupabaseAuthEnabled()) {
    const user = await getAuthenticatedUser().catch(() => null);
    if (!user) {
      return NextResponse.json({ error: "Sign in to load FX rates." }, { status: 401, headers: NO_STORE });
    }
  }

  const ip = getClientIp(req);
  const rpm = Number(process.env.RATE_LIMIT_PUBLIC_RPM ?? 30);
  const limit = await checkRateLimit(`fx:${ip}`, Number.isFinite(rpm) ? rpm : 30);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } }
    );
  }
  try {
    const url = getSafeHttpsUrl(process.env.FX_API_URL, "https://open.er-api.com/v6/latest/USD");
    const res = await fetch(url, { next: { revalidate: 30 }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error("Upstream FX error");
    const data = await res.json();
    const inr = Number(data?.rates?.INR);
    if (!Number.isFinite(inr) || inr < 50 || inr > 150) throw new Error("Invalid FX rate");
    return NextResponse.json(
      { usdInr: inr, source: "live", updatedAt: new Date().toISOString() },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error("[FX API Error]", err);
    return NextResponse.json(
      { usdInr: 92.9955, source: "snapshot", updatedAt: "2026-11-29T00:30:00Z" },
      { headers: NO_STORE }
    );
  }
}
