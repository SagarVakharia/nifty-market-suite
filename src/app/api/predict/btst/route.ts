import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rateLimit";
import { getClientIp } from "@/lib/security";
import { readJsonBody, RequestBodyError } from "@/lib/requestBody";
import { validateBtstInput } from "@/lib/validation";
import { computeBtstCall } from "@/lib/whatsappDigest";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rpm = Number(process.env.RATE_LIMIT_COMPUTE_RPM ?? 20);
  const limit = await checkRateLimit(`btst:${ip}`, Number.isFinite(rpm) ? rpm : 20);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec), "Cache-Control": "no-store" } }
    );
  }

  let body: unknown;
  try {
    body = await readJsonBody(req, 2048);
  } catch (error) {
    if (error instanceof RequestBodyError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }

  const parsed = validateBtstInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const { score, gap, signal } = computeBtstCall(parsed.data);
    return NextResponse.json({ score, gap, signal });
  } catch (err) {
    console.error("[BTST Predict Error]", err);
    return NextResponse.json({ error: "Unable to process prediction request." }, { status: 500 });
  }
}
