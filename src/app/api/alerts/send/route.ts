import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/brokerServer";
import { checkRateLimit } from "@/lib/rateLimit";
import { readJsonBody, RequestBodyError } from "@/lib/requestBody";
import {
  authorizeAlertDispatch,
  getClientIp,
  hasValidCronSecret,
  isSupabaseAuthEnabled,
  requireJsonContentType,
  verifySameOrigin,
} from "@/lib/security";
import { dispatchWhatsAppMessage, getConfiguredProvider } from "@/lib/whatsappDigest";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(req: NextRequest) {
  const hasCron = hasValidCronSecret(req);
  if (!hasCron && !verifySameOrigin(req)) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403, headers: NO_STORE });
  }
  if (!requireJsonContentType(req)) {
    return NextResponse.json({ error: "Request must use application/json." }, { status: 400, headers: NO_STORE });
  }

  const ip = getClientIp(req);
  const rpm = Number(process.env.RATE_LIMIT_ALERT_RPM ?? 5);
  const limit = await checkRateLimit(`alert:${ip}`, Number.isFinite(rpm) ? rpm : 5);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Alert rate limit exceeded" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  const user = isSupabaseAuthEnabled()
    ? await getAuthenticatedUser().catch(() => null)
    : null;
  const auth = authorizeAlertDispatch(req, Boolean(user));
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE });
  }

  const provider = getConfiguredProvider();
  if (!provider) {
    return NextResponse.json(
      {
        error:
          "No alert provider configured yet. Add TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID in server environment variables.",
      },
      { status: 503, headers: NO_STORE }
    );
  }

  let body: unknown;
  try {
    body = await readJsonBody(req, 8192);
  } catch (error) {
    if (error instanceof RequestBodyError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: NO_STORE });
    }
    throw error;
  }

  try {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400, headers: NO_STORE });
    }
    const payload = body as Record<string, unknown>;
    if (Object.keys(payload).some((key) => key !== "message")) {
      return NextResponse.json({ error: "Unexpected field in request." }, { status: 400, headers: NO_STORE });
    }
    const rawMsg = payload.message;
    const message =
      typeof rawMsg === "string"
        ? rawMsg.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").trim()
        : "";
    if (!message || message.length > 2500) {
      return NextResponse.json(
        { error: "Message must be 1–2500 characters." },
        { status: 400, headers: NO_STORE }
      );
    }

    const result = await dispatchWhatsAppMessage(message);
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (err) {
    console.error("[Alert Send Error]", err);
    return NextResponse.json(
      { error: "Failed to dispatch alert via upstream provider." },
      { status: 502, headers: NO_STORE }
    );
  }
}
