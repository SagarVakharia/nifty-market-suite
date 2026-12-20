import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rateLimit";
import { getClientIp } from "@/lib/security";
import { getBrokerId } from "@/lib/brokers";
import {
  getAuthenticatedUser,
  isDemoAccountEmail,
  removeBrokerConnection,
} from "@/lib/brokerServer";

interface RouteContext {
  params: Promise<{ broker: string }>;
}

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function DELETE(req: NextRequest, context: RouteContext) {
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403, headers: NO_STORE });
  }
  const { broker: rawBroker } = await context.params;
  const broker = getBrokerId(rawBroker);
  if (!broker) {
    return NextResponse.json({ error: "Unsupported broker." }, { status: 404, headers: NO_STORE });
  }
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to disconnect a broker." }, { status: 401, headers: NO_STORE });
  }
  const ipLimit = await checkRateLimit(`broker-disconnect-ip:${getClientIp(req)}`, 30);
  const accountLimit = await checkRateLimit(`broker-disconnect-user:${user.id}`, 20);
  if (!ipLimit.allowed || !accountLimit.allowed) {
    const retryAfterSec = Math.max(ipLimit.retryAfterSec, accountLimit.retryAfterSec);
    return NextResponse.json(
      { error: "Too many disconnect attempts. Try again shortly." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(retryAfterSec) } }
    );
  }
  if (isDemoAccountEmail(user.email)) {
    return NextResponse.json(
      { error: "Broker connections are disabled for the demo account." },
      { status: 403, headers: NO_STORE }
    );
  }
  try {
    await removeBrokerConnection(user.id, broker);
    return NextResponse.json({ disconnected: true }, { headers: NO_STORE });
  } catch (error) {
    console.error(`[Broker Disconnect: ${broker}]`, error);
    return NextResponse.json({ error: "Unable to disconnect this broker." }, { status: 500, headers: NO_STORE });
  }
}
