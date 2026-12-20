import { NextRequest, NextResponse } from "next/server";
import {
  AuthRequestError,
  createSupabaseAuthClient,
  readAuthCredentials,
} from "@/lib/authProxy";
import { checkRateLimit, getAuthLoginRetryAfter, recordAuthLoginAttempt } from "@/lib/rateLimit";
import { getClientIp } from "@/lib/security";

const NO_STORE = { "Cache-Control": "no-store" };

function authIpLimit() {
  const limit = Number(process.env.RATE_LIMIT_AUTH_IP_RPM ?? 10);
  return Number.isFinite(limit) && limit >= 1 ? Math.min(1000, Math.floor(limit)) : 10;
}

export async function POST(req: NextRequest) {
  try {
    const ipLimit = await checkRateLimit(
      `auth-ip:${getClientIp(req)}`,
      authIpLimit()
    );
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Try again shortly." },
        { status: 429, headers: { ...NO_STORE, "Retry-After": String(ipLimit.retryAfterSec) } }
      );
    }

    const credentials = await readAuthCredentials(req);
    const accountRetryAfter = await getAuthLoginRetryAfter(credentials.email);
    if (accountRetryAfter > 0) {
      return NextResponse.json(
        { error: "Unable to sign in right now. Try again shortly." },
        { status: 429, headers: { ...NO_STORE, "Retry-After": String(accountRetryAfter) } }
      );
    }

    const { data, error } = await createSupabaseAuthClient().auth.signInWithPassword(credentials);
    if (error) {
      if (error.status === 429) {
        return NextResponse.json(
          { error: "Too many sign-in attempts. Try again shortly." },
          { status: 429, headers: { ...NO_STORE, "Retry-After": "60" } }
        );
      }
      await recordAuthLoginAttempt(credentials.email, false);
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401, headers: NO_STORE }
      );
    }

    if (!data.session) {
      await recordAuthLoginAttempt(credentials.email, false);
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401, headers: NO_STORE }
      );
    }

    await recordAuthLoginAttempt(credentials.email, true);
    return NextResponse.json(
      {
        session: {
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        },
      },
      { headers: NO_STORE }
    );
  } catch (error) {
    if (error instanceof AuthRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: NO_STORE });
    }
    console.error(
      "[Auth Login] Authentication request failed.",
      error instanceof Error
        ? { name: error.name, message: error.message }
        : { name: "Unknown error" }
    );
    return NextResponse.json(
      { error: "Sign-in is temporarily unavailable. Please try again." },
      { status: 503, headers: NO_STORE }
    );
  }
}
