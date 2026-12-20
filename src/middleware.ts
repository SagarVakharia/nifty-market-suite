import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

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
  const isStaticAsset = pathname.startsWith("/_next/") || /\.[^/]+$/.test(pathname);
  const isBypassRoute = isApiRoute || isStaticAsset;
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
        requestedUrl.origin === req.nextUrl.origin &&
        requestedUrl.pathname !== "/login" &&
        requestedUrl.pathname !== "/signup"
          ? `${requestedUrl.pathname}${requestedUrl.search}${requestedUrl.hash}`
          : "/";
      redirectWithCookies(new URL(safeNextPath, req.url));
    } else if (!isBypassRoute && !isAuthRoute && !data.user) {
      redirectWithCookies(loginUrl);
    }
  } else if (!isBypassRoute && !isAuthRoute) {
    redirectWithCookies(loginUrl);
  }

  res.headers.set("Content-Security-Policy", CSP_DIRECTIVES);
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.headers.set("X-DNS-Prefetch-Control", "off");
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  res.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  if (!isDev) {
    res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  }
  return res;
}
