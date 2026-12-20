import { NextRequest, NextResponse } from "next/server";
import {
  AuthRequestError,
  createSupabaseAuthClient,
  readAuthCredentials,
} from "@/lib/authProxy";
import { checkRateLimit } from "@/lib/rateLimit";
import { getClientIp } from "@/lib/security";

const NO_STORE = { "Cache-Control": "no-store" };

function authIpLimit() {
  const limit = Number(process.env.RATE_LIMIT_AUTH_IP_RPM ?? 10);
  return Number.isFinite(limit) && limit >= 1 ? Math.min(1000, Math.floor(limit)) : 10;
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const ipLimit = await checkRateLimit(`auth-ip:${ip}`, authIpLimit(), 60_000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many account creation attempts. Try again shortly." },
        { status: 429, headers: { ...NO_STORE, "Retry-After": String(ipLimit.retryAfterSec) } }
      );
    }

    const credentials = await readAuthCredentials(req);
    const accountLimit = await checkRateLimit(
      `auth-signup-account:${credentials.email}`,
      3,
      86_400_000
    );
    if (!accountLimit.allowed) {
      return NextResponse.json(
        { error: "Unable to create an account with those details right now." },
        { status: 429, headers: { ...NO_STORE, "Retry-After": String(accountLimit.retryAfterSec) } }
      );
    }

    const { data, error } = await createSupabaseAuthClient().auth.signUp({
      email: credentials.email,
      password: credentials.password,
      options: {
        emailRedirectTo: `${req.nextUrl.origin}/login?confirmed=1`,
      },
    });
    if (error) {
      return NextResponse.json(
        { error: "Unable to create an account with those details." },
        { status: error.status === 429 ? 429 : 400, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      data.session
        ? {
            session: {
              access_token: data.session.access_token,
              refresh_token: data.session.refresh_token,
            },
          }
        : { needsEmailConfirmation: true },
      { headers: NO_STORE }
    );
  } catch (error) {
    if (error instanceof AuthRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: NO_STORE });
    }
    console.error(
      "[Auth Signup] Account creation request failed.",
      error instanceof Error ? error.name : "Unknown error"
    );
    return NextResponse.json(
      { error: "Account creation is temporarily unavailable. Please try again." },
      { status: 503, headers: NO_STORE }
    );
  }
}
