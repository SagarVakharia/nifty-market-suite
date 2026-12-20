import { NextRequest, NextResponse } from "next/server";
import { getBrokerHoldings, getBrokerId } from "@/lib/brokers";
import { BrokerApiError } from "@/lib/brokerErrors";
import { checkRateLimit } from "@/lib/rateLimit";
import { getClientIp } from "@/lib/security";
import { decryptAccessToken } from "@/lib/upstox";
import {
  getAuthenticatedUser,
  getBrokerConnection,
  isDemoAccountEmail,
} from "@/lib/brokerServer";
import { DEMO_HOLDINGS } from "@/lib/demoAccount";

interface RouteContext {
  params: Promise<{ broker: string }>;
}

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(req: NextRequest, context: RouteContext) {
  const { broker: rawBroker } = await context.params;
  const broker = getBrokerId(rawBroker);
  if (!broker) {
    return NextResponse.json({ error: "Unsupported broker." }, { status: 404, headers: NO_STORE });
  }
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to view holdings." }, { status: 401, headers: NO_STORE });
  }
  const limit = await checkRateLimit(`broker-holdings:${broker}:${user.id}`, 30);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many holdings refreshes. Try again shortly." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } }
    );
  }
  const ipLimit = await checkRateLimit(`broker-holdings-ip:${broker}:${getClientIp(req)}`, 120);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many holdings refreshes from this network. Try again shortly." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(ipLimit.retryAfterSec) } }
    );
  }

  if (isDemoAccountEmail(user.email)) {
    if (broker !== "upstox") {
      return NextResponse.json(
        { error: "The demo account only contains sample portfolio data." },
        { status: 404, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { broker, holdings: DEMO_HOLDINGS, fetchedAt: new Date().toISOString(), demo: true },
      { headers: NO_STORE }
    );
  }

  try {
    const connection = await getBrokerConnection(user.id, broker);
    if (!connection) {
      return NextResponse.json({ error: "Connect this broker to view holdings." }, { status: 404, headers: NO_STORE });
    }
    if (connection.token_expires_at && Date.parse(connection.token_expires_at) <= Date.now()) {
      return NextResponse.json(
        { error: "Broker authorization has expired. Reconnect your account." },
        { status: 401, headers: NO_STORE }
      );
    }
    const accessToken = decryptAccessToken(
      connection.encrypted_access_token,
      connection.token_iv,
      connection.token_auth_tag
    );
    const holdings = await getBrokerHoldings(broker, accessToken, connection.broker_account_id);
    return NextResponse.json(
      { broker, holdings, fetchedAt: new Date().toISOString() },
      { headers: NO_STORE }
    );
  } catch (error) {
    if (error instanceof BrokerApiError && [401, 403].includes(error.status)) {
      return NextResponse.json(
        { error: "Broker authorization expired or was rejected. Reconnect your account." },
        { status: 401, headers: NO_STORE }
      );
    }
    console.error(`[Broker Holdings: ${broker}]`, error);
    return NextResponse.json(
      { error: "Unable to load broker holdings." },
      { status: error instanceof BrokerApiError ? 502 : 500, headers: NO_STORE }
    );
  }
}
