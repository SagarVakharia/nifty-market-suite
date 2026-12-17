import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rateLimit";
import { dispatchWhatsAppMessage, getConfiguredProvider } from "@/lib/whatsappDigest";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const rpm = Number(process.env.RATE_LIMIT_ALERT_RPM ?? 5);
  const limit = checkRateLimit(`alert:${ip}`, Number.isFinite(rpm) ? rpm : 5);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Alert rate limit exceeded" }, { status: 429 });
  }

  const provider = getConfiguredProvider();
  if (!provider) {
    return NextResponse.json(
      {
        error:
          "No alert provider configured yet. Add TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID (free) in .env.local and restart the server.",
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 2500) {
      return NextResponse.json({ error: "Message must be 1–2500 characters." }, { status: 400 });
    }

    const result = await dispatchWhatsAppMessage(message);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[Alert Send Error]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to dispatch alert." },
      { status: 502 }
    );
  }
}
