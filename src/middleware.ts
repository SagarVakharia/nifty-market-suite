import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getExpectedRequestOrigins } from "@/lib/origin";

const isDev = process.env.NODE_ENV !== "production";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
let supabaseOrigin = "";
if (supabaseUrl) {
  try {
    const parsedUrl = new URL(supabaseUrl);
    if (parsedUrl.protocol === "https:" || parsedUrl.hostname === "localhost") {
      supabaseOrigin = ` ${parsedUrl.origin}`;
    }
  } catch {
    supabaseOrigin = "";
  }
}

const CSP_DIRECTIVES = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${supabaseOrigin}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const pathname = req.nextUrl.pathname;
  const isApiRoute = pathname === "/api" || pathname.startsWith("/api/");
  const isStaticAsset =
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/_next/image") ||
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml";
  const isBypassRoute = isApiRoute || isStaticAsset;

  const setSecurityHeaders = (target: NextResponse) => {
    target.headers.set("Content-Security-Policy", CSP_DIRECTIVES);
    target.headers.set("X-Content-Type-Options", "nosniff");
    target.headers.set("X-Frame-Options", "DENY");
    target.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    target.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    target.headers.set("X-DNS-Prefetch-Control", "off");
    target.headers.set("Cross-Origin-Opener-Policy", "same-origin");
    target.headers.set("Cross-Origin-Resource-Policy", "same-origin");
    target.headers.set("Vary", "Origin");
    if (!isDev) {
      target.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
    }
    return target;
  };

  // Strict CORS enforcement on API routes (never wildcard `*`)
  if (isApiRoute) {
    const requestOrigin = req.headers.get("origin")?.trim() || "";
    const allowedOrigins = getExpectedRequestOrigins(req);
    let parsedOrigin = "";
    try {
      if (requestOrigin) parsedOrigin = new URL(requestOrigin).origin;
    } catch {
      parsedOrigin = "";
    }
    const isSameOrigin = Boolean(parsedOrigin && allowedOrigins.has(parsedOrigin));

    if (req.method === "OPTIONS") {
      if (!isSameOrigin) {
        return setSecurityHeaders(
          NextResponse.json({ error: "Cross-origin preflight rejected." }, { status: 403 })
        );
      }
      const preflight = new NextResponse(null, { status: 204 });
      preflight.headers.set("Access-Control-Allow-Origin", parsedOrigin);
      preflight.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
      preflight.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, x-alert-secret");
      preflight.headers.set("Access-Control-Max-Age", "600");
      return setSecurityHeaders(preflight);
    }

    if (requestOrigin && !isSameOrigin) {
      return setSecurityHeaders(
        NextResponse.json({ error: "Cross-origin API request rejected." }, { status: 403 })
      );
    }
  }
  const isSignInRoute = pathname === "/login" || pathname === "/signup";
  const isPasswordRecoveryRoute =
    pathname === "/forgot-password" || pathname === "/reset-password";
  const isAuthRoute = isSignInRoute || isPasswordRecoveryRoute;
  const hasSupabaseAuthCookie = req.cookies
    .getAll()
    .some(
      ({ name }) =>
        name === "sb-access-token" || (name.startsWith("sb-") && name.includes("-auth-token"))
    );

  const redirectWithCookies = (url: URL) => {
    const redirect = NextResponse.redirect(url);
    for (const cookie of res.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    res = redirect;
  };
  const loginUrl = new URL("/login", req.url);
  if (!isAuthRoute && !isBypassRoute) {
    loginUrl.searchParams.set("next", `${pathname}${req.nextUrl.search}`);
  }

  if (!isStaticAsset && supabaseUrl && supabaseAnonKey && hasSupabaseAuthCookie) {
    try {
      const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
          getAll() {
            return req.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value));
            res = NextResponse.next({ request: req });
            cookiesToSet.forEach(({ name, value, options }) => {
              res.cookies.set(name, value, options);
            });
          },
        },
      });
      const { data } = await supabase.auth.getUser();
      if (isSignInRoute && data.user) {
        const requestedPath = req.nextUrl.searchParams.get("next");
        const requestedUrl =
          requestedPath &&
          requestedPath.startsWith("/") &&
          !requestedPath.startsWith("//") &&
          !requestedPath.includes("\\")
            ? new URL(requestedPath, req.url)
            : null;
        const safeNextPath =
          requestedUrl &&
          getExpectedRequestOrigins(req).has(requestedUrl.origin) &&
          requestedUrl.pathname !== "/login" &&
          requestedUrl.pathname !== "/signup"
            ? `${requestedUrl.pathname}${requestedUrl.search}${requestedUrl.hash}`
            : "/";
        redirectWithCookies(new URL(safeNextPath, req.url));
      } else if (!isBypassRoute && !isAuthRoute && !data.user) {
        redirectWithCookies(loginUrl);
      }
    } catch {
      // Fail closed if session verification errors on a protected route.
      if (!isBypassRoute && !isAuthRoute) {
        redirectWithCookies(loginUrl);
      }
    }
  } else if (!isBypassRoute && !isAuthRoute) {
    redirectWithCookies(loginUrl);
  }

  return setSecurityHeaders(res);
}
