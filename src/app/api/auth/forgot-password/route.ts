import { NextRequest, NextResponse } from "next/server";
import {
  AuthRequestError,
  createSupabaseAuthClient,
  readAuthEmailOnly,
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
    const ipLimit = await checkRateLimit(`auth-forgot-ip:${getClientIp(req)}`, authIpLimit(), 60_000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many password reset requests. Try again shortly." },
        { status: 429, headers: { ...NO_STORE, "Retry-After": String(ipLimit.retryAfterSec) } }
      );
    }

    const email = await readAuthEmailOnly(req);
    const accountLimit = await checkRateLimit(`auth-forgot-account:${email}`, 3, 3_600_000);
    if (!accountLimit.allowed) {
      return NextResponse.json(
        {
          ok: true,
          message:
            "If an account exists for that email, a password-reset link will be sent. Check your inbox and spam folder.",
        },
        { headers: NO_STORE }
      );
    }

    const trustedOrigin = req.headers.get("origin")?.trim() || req.nextUrl.origin;
    const redirectTo = new URL("/reset-password", trustedOrigin).toString();
    const { error } = await createSupabaseAuthClient().auth.resetPasswordForEmail(email, {
      redirectTo,
    });
    if (error && error.status === 429) {
      return NextResponse.json(
        { error: "Too many password reset requests. Try again shortly." },
        { status: 429, headers: { ...NO_STORE, "Retry-After": "60" } }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message:
          "If an account exists for that email, a password-reset link will be sent. Check your inbox and spam folder.",
      },
      { headers: NO_STORE }
    );
  } catch (error) {
    if (error instanceof AuthRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: NO_STORE });
    }
    console.error(
      "[Auth Forgot Password] Request failed.",
      error instanceof Error ? error.name : "Unknown error"
    );
    return NextResponse.json(
      { error: "Password recovery is temporarily unavailable. Please try again later." },
      { status: 503, headers: NO_STORE }
    );
  }
}
