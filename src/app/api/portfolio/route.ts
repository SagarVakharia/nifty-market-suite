import { NextRequest, NextResponse } from "next/server";
import { getLivePortfolio } from "@/lib/liveMarket";
import { checkRateLimit } from "@/lib/rateLimit";
import { getClientIp } from "@/lib/security";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rpm = Number(process.env.RATE_LIMIT_PUBLIC_RPM ?? 30);
  const limit = await checkRateLimit(`portfolio:${ip}`, Number.isFinite(rpm) ? rpm : 30);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  const forceRefresh = req.nextUrl.searchParams.get("refresh") === "1";
  try {
    const payload = await getLivePortfolio(forceRefresh);
    return NextResponse.json(payload);
  } catch (err) {
    console.error("[Portfolio API Error]", err);
    return NextResponse.json({ error: "Unable to load portfolio data." }, { status: 500 });
  }
}
