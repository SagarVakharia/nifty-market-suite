import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  beginDhanConsent,
  getBrokerId,
  getBrokerLoginUrl,
} from "@/lib/brokers";
import { checkRateLimit } from "@/lib/rateLimit";
import {
  getClientIp,
  requireJsonContentType,
  signPayload,
  verifySameOrigin,
} from "@/lib/security";
import { readJsonBody, RequestBodyError } from "@/lib/requestBody";
import { getAuthenticatedUser, isDemoAccountEmail } from "@/lib/brokerServer";

const STATE_COOKIE = "broker_oauth_state";
const NO_STORE = { "Cache-Control": "private, no-store" };

interface RouteContext {
  params: Promise<{ broker: string }>;
}

export async function POST(req: NextRequest, context: RouteContext) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403, headers: NO_STORE });
  }
  if (!requireJsonContentType(req)) {
    return NextResponse.json({ error: "Request must use application/json." }, { status: 400, headers: NO_STORE });
  }

  const ipLimit = await checkRateLimit(`broker-connect-ip:${getClientIp(req)}`, 30);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many broker connection attempts. Try again shortly." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(ipLimit.retryAfterSec) } }
    );
  }

  const { broker: rawBroker } = await context.params;
  const broker = getBrokerId(rawBroker);
  if (!broker) {
    return NextResponse.json({ error: "Unsupported broker." }, { status: 404, headers: NO_STORE });
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in before connecting a broker account." }, { status: 401, headers: NO_STORE });
  }
  if (isDemoAccountEmail(user.email)) {
    return NextResponse.json(
      { error: "Broker connections are disabled for the demo account." },
      { status: 403, headers: NO_STORE }
    );
  }
  const userId = user.id;
  const accountLimit = await checkRateLimit(`broker-connect-user:${userId}`, 10);
  if (!accountLimit.allowed) {
    return NextResponse.json(
      { error: "Too many broker connection attempts. Try again shortly." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(accountLimit.retryAfterSec) } }
    );
  }

  let dhanClientId: string | null = null;
  if (broker === "dhan") {
    let body: unknown;
    try {
      body = await readJsonBody(req, 2048);
    } catch (error) {
      if (error instanceof RequestBodyError) {
        return NextResponse.json({ error: error.message }, { status: error.status, headers: NO_STORE });
      }
      throw error;
    }
    const rawClientId =
      body && typeof body === "object" && !Array.isArray(body)
        ? (body as Record<string, unknown>).clientId
        : null;
    if (typeof rawClientId !== "string" || !/^[A-Za-z0-9]{4,24}$/.test(rawClientId.trim())) {
      return NextResponse.json({ error: "Enter a valid Dhan client ID." }, { status: 400, headers: NO_STORE });
    }
    dhanClientId = rawClientId.trim();
  }

  try {
    const state = randomBytes(32).toString("base64url");
    const authorizationUrl =
      broker === "dhan"
        ? await beginDhanConsent(dhanClientId!)
        : getBrokerLoginUrl(broker, state);
    const cookiePayload = signPayload(
      JSON.stringify({ broker, state, userId, dhanClientId })
    );
    const response = NextResponse.json({ authorizationUrl }, { headers: NO_STORE });
    response.cookies.set(STATE_COOKIE, cookiePayload, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/brokers",
      maxAge: 600,
    });
    return response;
  } catch (error) {
    console.error(`[Broker Connect: ${broker}]`, error);
    return NextResponse.json(
      { error: "Unable to start the broker connection. Check the broker configuration and try again." },
      { status: 503, headers: NO_STORE }
    );
  }
}
