import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/brokerServer";
import { getLiveMarketOverview, getLiveResearch } from "@/lib/liveMarket";
import { checkRateLimit } from "@/lib/rateLimit";
import { getClientIp, isSupabaseAuthEnabled } from "@/lib/security";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(req: NextRequest) {
  if (isSupabaseAuthEnabled()) {
    const user = await getAuthenticatedUser().catch(() => null);
    if (!user) {
      return NextResponse.json({ error: "Sign in to load market data." }, { status: 401, headers: NO_STORE });
    }
  }

  const ip = getClientIp(req);
  const rpm = Number(process.env.RATE_LIMIT_PUBLIC_RPM ?? 30);
  const limit = await checkRateLimit(`market:${ip}`, Number.isFinite(rpm) ? rpm : 30);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  const forceRefresh = req.nextUrl.searchParams.get("refresh") === "1";
  const scope = req.nextUrl.searchParams.get("scope");

  try {
    if (scope === "research") {
      const research = await getLiveResearch(forceRefresh);
      return NextResponse.json(research, { headers: NO_STORE });
    }

    const overview = await getLiveMarketOverview(forceRefresh);
    return NextResponse.json(overview, { headers: NO_STORE });
  } catch (err) {
    console.error("[Live Market API Error]", err);
    return NextResponse.json({ error: "Unable to load live market data." }, { status: 500, headers: NO_STORE });
  }
}
