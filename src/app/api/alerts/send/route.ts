import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const rpm = Number(process.env.RATE_LIMIT_ALERT_RPM ?? 5);
  const limit = checkRateLimit(`alert:${ip}`, Number.isFinite(rpm) ? rpm : 5);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Alert rate limit exceeded" }, { status: 429 });
  }
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM;
  const to = process.env.ALERT_TO_NUMBER;
  if (!sid || !token || !from || !to) {
    return NextResponse.json({ error: "Messaging provider not configured on server." }, { status: 503 });
  }
  try {
    const body = await req.json();
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 800) {
      return NextResponse.json({ error: "Message must be 1–800 characters." }, { status: 400 });
    }
    const form = new URLSearchParams({ From: from, To: to, Body: message });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: form.toString()
    });
    if (!res.ok) throw new Error("Upstream messaging error");
    return NextResponse.json({ sent: true });
  } catch (err) {
    console.error("[Alert Send Error]", err);
    return NextResponse.json({ error: "Failed to dispatch alert." }, { status: 502 });
  }
}
