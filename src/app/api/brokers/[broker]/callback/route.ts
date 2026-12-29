import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { exchangeBrokerAuthorization, getBrokerId } from "@/lib/brokers";
import { checkRateLimit } from "@/lib/rateLimit";
import { getClientIp, verifySignedPayload } from "@/lib/security";
import {
  getAuthenticatedUser,
  isDemoAccountEmail,
  saveBrokerConnection,
} from "@/lib/brokerServer";

const STATE_COOKIE = "broker_oauth_state";

interface RouteContext {
  params: Promise<{ broker: string }>;
}

interface OAuthState {
  broker: string;
  state: string;
  userId: string;
  dhanClientId: string | null;
}

function redirectToAccount(req: NextRequest, broker: string, result: string) {
  const origin = req.nextUrl.origin;
  const destination =
    result === "connected"
      ? new URL("/", origin)
      : new URL(`/account?broker=${encodeURIComponent(broker)}&connection=${result}`, origin);
  const response = NextResponse.redirect(
    destination
  );
  response.headers.set("Cache-Control", "private, no-store");
  response.cookies.set(STATE_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/brokers",
    maxAge: 0,
  });
  return response;
}

function readOAuthState(value: string | undefined): OAuthState | null {
  const decoded = verifySignedPayload(value);
  if (!decoded) return null;
  try {
    const parsed: unknown = JSON.parse(decoded);
    if (!parsed || typeof parsed !== "object") return null;
    const state = parsed as Record<string, unknown>;
    if (
      typeof state.broker !== "string" ||
      state.broker.length > 16 ||
      typeof state.state !== "string" ||
      state.state.length !== 43 ||
      typeof state.userId !== "string" ||
      state.userId.length > 128 ||
      (state.dhanClientId !== null &&
        (typeof state.dhanClientId !== "string" || state.dhanClientId.length > 24))
    ) {
      return null;
    }
    return {
      broker: state.broker,
      state: state.state,
      userId: state.userId,
      dhanClientId: state.dhanClientId,
    };
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest, context: RouteContext) {
  const ipLimit = await checkRateLimit(`broker-callback:${getClientIp(req)}`, 30);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many broker callback requests. Try again shortly." },
      { status: 429, headers: { "Cache-Control": "private, no-store", "Retry-After": String(ipLimit.retryAfterSec) } }
    );
  }

  const { broker: rawBroker } = await context.params;
  const broker = getBrokerId(rawBroker);
  if (!broker) return redirectToAccount(req, "unknown", "failed");

  const user = await getAuthenticatedUser();
  const oauthState = readOAuthState(req.cookies.get(STATE_COOKIE)?.value);
  if (!user || !oauthState || oauthState.broker !== broker || oauthState.userId !== user.id) {
    return redirectToAccount(req, broker, "invalid_state");
  }
  if (isDemoAccountEmail(user.email)) {
    return redirectToAccount(req, broker, "demo_disabled");
  }

  const params = req.nextUrl.searchParams;
  if (params.has("error")) return redirectToAccount(req, broker, "cancelled");
  if (broker !== "dhan") {
    const returnedState = params.get("state") ?? "";
    if (returnedState.length !== oauthState.state.length) {
      return redirectToAccount(req, broker, "invalid_state");
    }
    const returnedBuffer = Buffer.from(returnedState);
    const expectedBuffer = Buffer.from(oauthState.state);
    if (!timingSafeEqual(returnedBuffer, expectedBuffer)) {
      return redirectToAccount(req, broker, "invalid_state");
    }
  }
  if (broker === "zerodha" && params.get("status") !== "success") {
    return redirectToAccount(req, broker, "cancelled");
  }

  try {
    const token = await exchangeBrokerAuthorization(
      broker,
      params,
      oauthState.dhanClientId ?? undefined
    );
    await saveBrokerConnection(
      user.id,
      broker,
      token.accessToken,
      token.expiresAt,
      token.accountId
    );
    return redirectToAccount(req, broker, "connected");
  } catch (error) {
    console.error(`[Broker OAuth Callback: ${broker}]`, error);
    return redirectToAccount(req, broker, "failed");
  }
}
