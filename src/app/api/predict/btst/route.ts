import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/brokerServer";
import { checkRateLimit } from "@/lib/rateLimit";
import {
  getClientIp,
  isSupabaseAuthEnabled,
  requireJsonContentType,
  verifySameOrigin,
} from "@/lib/security";
import { readJsonBody, RequestBodyError } from "@/lib/requestBody";
import { validateBtstInput } from "@/lib/validation";
import { computeBtstCall } from "@/lib/whatsappDigest";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403, headers: NO_STORE });
  }
  if (!requireJsonContentType(req)) {
    return NextResponse.json({ error: "Request must use application/json." }, { status: 400, headers: NO_STORE });
  }
  if (isSupabaseAuthEnabled()) {
    const user = await getAuthenticatedUser().catch(() => null);
    if (!user) {
      return NextResponse.json({ error: "Sign in to compute BTST signals." }, { status: 401, headers: NO_STORE });
    }
  }

  const ip = getClientIp(req);
  const rpm = Number(process.env.RATE_LIMIT_COMPUTE_RPM ?? 20);
  const limit = await checkRateLimit(`btst:${ip}`, Number.isFinite(rpm) ? rpm : 20);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await readJsonBody(req, 2048);
  } catch (error) {
    if (error instanceof RequestBodyError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: NO_STORE });
    }
    throw error;
  }

  const parsed = validateBtstInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400, headers: NO_STORE });
  }

  try {
    const { score, gap, signal } = computeBtstCall(parsed.data);
    return NextResponse.json({ score, gap, signal }, { headers: NO_STORE });
  } catch (err) {
    console.error("[BTST Predict Error]", err);
    return NextResponse.json({ error: "Unable to process prediction request." }, { status: 500, headers: NO_STORE });
  }
}
