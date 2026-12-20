import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rateLimit";
import {
  getAuthenticatedUser,
  isDemoAccountEmail,
  listBrokerConnections,
} from "@/lib/brokerServer";
import type { BrokerConnectionStatus, BrokerId } from "@/lib/brokerTypes";

const NO_STORE = { "Cache-Control": "private, no-store" };
const BROKERS: BrokerId[] = ["upstox", "zerodha", "dhan"];

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to view broker connections." }, { status: 401, headers: NO_STORE });
  }
  const limit = await checkRateLimit(`broker-connections:${user.id}`, 60);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many connection status requests. Try again shortly." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  try {
    if (isDemoAccountEmail(user.email)) {
      return NextResponse.json(
        {
          demoAccount: true,
          connections: [
            {
              broker: "upstox",
              connected: true,
              accountId: null,
              expiresAt: null,
              expired: false,
              connectedAt: null,
            },
          ] satisfies BrokerConnectionStatus[],
        },
        { headers: NO_STORE }
      );
    }

    const stored = await listBrokerConnections(user.id);
    const connections: BrokerConnectionStatus[] = BROKERS.map((broker) => {
      const row = stored.find((item) => item.broker === broker);
      const expiresAt = row?.token_expires_at ?? null;
      return {
        broker,
        connected: Boolean(row),
        accountId: row?.broker_account_id ?? null,
        expiresAt,
        expired: expiresAt ? Date.parse(expiresAt) <= Date.now() : false,
        connectedAt: row?.updated_at ?? null,
      };
    });
    return NextResponse.json({ connections, demoAccount: false }, { headers: NO_STORE });
  } catch (error) {
    console.error("[Broker Connections]", error);
    return NextResponse.json({ error: "Unable to load broker connections." }, { status: 500, headers: NO_STORE });
  }
}
