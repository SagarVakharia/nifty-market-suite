import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rateLimit";
import { validateBtstInput } from "@/lib/validation";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const rpm = Number(process.env.RATE_LIMIT_COMPUTE_RPM ?? 20);
  const limit = checkRateLimit(ip, Number.isFinite(rpm) ? rpm : 20);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  try {
    const body = await req.json();
    const parsed = validateBtstInput(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { giftNifty, spPct, indiaVix, usdInr, baseNifty } = parsed.data;
    const decFut = baseNifty ?? 25699.3;
    const gap = giftNifty - decFut;
    let score =
      20 +
      Math.max(-40, Math.min(40, gap / 6)) +
      Math.max(-25, Math.min(25, spPct * 12)) -
      Math.max(0, (indiaVix - 15) * 3) -
      Math.max(-10, Math.min(10, (usdInr - 92.5) * 10));
    score = Math.max(-100, Math.min(100, Math.round(score)));
    const signal =
      score >= 45
        ? "BTST LONG · CAUTIOUS BULLISH"
        : score >= 10
        ? "MILD LONG / SCALP ONLY"
        : score > -25
        ? "NO BTST · WAIT FOR OPEN"
        : "BTST SHORT BIAS";
    return NextResponse.json({ score, gap: +gap.toFixed(2), signal });
  } catch (err) {
    console.error("[BTST Predict Error]", err);
    return NextResponse.json({ error: "Unable to process prediction request." }, { status: 400 });
  }
}
