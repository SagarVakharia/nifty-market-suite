"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { invalidateClientApiCache } from "@/lib/clientApiCache";
import {
  createSupabaseBrowserClient,
  invalidateCachedAuthUser,
} from "@/lib/supabase/browser";

const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

function getNextPath(): string {
  const requested = new URLSearchParams(window.location.search).get("next");
  if (!requested || !requested.startsWith("/") || requested.startsWith("//") || requested.includes("\\")) {
    return "/";
  }
  const target = new URL(requested, window.location.origin);
  return target.origin === window.location.origin ? `${target.pathname}${target.search}${target.hash}` : "/";
}

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const isSignUp = mode === "sign-up";

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.get("confirmed") === "1") {
      setStatus("Email confirmed. Sign in to continue.");
    } else if (query.get("password-reset") === "1") {
      setStatus("Password updated. Sign in with your new password.");
    }
  }, []);

  const handleSubmit = async () => {
    if (!email.trim() || !email.includes("@")) {
      setStatus("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setStatus("Password must be at least 8 characters.");
      return;
    }
    if (!supabaseConfigured) {
      setStatus("Sign-in is unavailable. The site administrator must configure Supabase.");
      return;
    }

    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch(`/api/auth/${isSignUp ? "signup" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const result = (await response.json()) as {
        error?: unknown;
        needsEmailConfirmation?: unknown;
        session?: { access_token?: unknown; refresh_token?: unknown };
      };

      if (!response.ok) {
        setStatus(
          typeof result.error === "string"
            ? result.error
            : "Unable to complete authentication. Please try again."
        );
      } else if (
        result.session &&
        typeof result.session.access_token === "string" &&
        typeof result.session.refresh_token === "string"
      ) {
        const { error } = await createSupabaseBrowserClient().auth.setSession({
          access_token: result.session.access_token,
          refresh_token: result.session.refresh_token,
        });
        if (error) {
          setStatus("Authentication succeeded, but the session could not be saved. Please sign in again.");
          return;
        }
        invalidateCachedAuthUser();
        invalidateClientApiCache();
        router.replace(getNextPath());
        router.refresh();
      } else if (isSignUp && result.needsEmailConfirmation === true) {
        setStatus("Account created. Check your email to confirm it, then sign in.");
      } else {
        setStatus("Unable to complete authentication. Please try again.");
      }
    } catch {
      setStatus("Unable to reach the sign-in service. Check the Supabase configuration.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="w-full max-w-md px-4">
      <section className="glass-card rounded-[28px] p-6 sm:p-8 space-y-6">
        <header className="space-y-2">
          <Link href="/" className="text-sm font-bold tracking-wide text-cyan-700 dark:text-cyan-300">
            NIFTY &amp; PORTFOLIO SUITE
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {isSignUp ? "Create your account" : "Sign in"}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {isSignUp
              ? "Create an app account to securely connect your trading portfolio."
              : "Sign in to continue to your portfolio and market workspace."}
          </p>
        </header>

        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Email</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full px-4 py-3 rounded-xl glass-pill-track text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Password</span>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                autoComplete={isSignUp ? "new-password" : "current-password"}
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void handleSubmit();
                }}
                className="w-full pl-4 pr-11 py-3 rounded-xl glass-pill-track text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-2 flex items-center justify-center px-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition"
              >
                {showPassword ? (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSubmit()}
            className="glass-cta-dark w-full px-4 py-3 rounded-full text-sm font-semibold disabled:opacity-50"
          >
            {busy ? "Please wait…" : isSignUp ? "Create account" : "Sign in"}
          </button>
          {!isSignUp && (
            <div className="text-right">
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
          )}
          {isSignUp && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Passwords must be at least 8 characters. Confirm your email if prompted.
            </p>
          )}
        </div>

        {status && (
          <p className="glass-subcard rounded-xl px-4 py-3 text-sm text-slate-800 dark:text-slate-100" role="status">
            {status}
          </p>
        )}

        <p className="text-sm text-center text-slate-600 dark:text-slate-300">
          {isSignUp ? "Already registered?" : "New to the application?"}{" "}
          <Link
            href={isSignUp ? "/login" : "/signup"}
            className="font-semibold text-sky-700 dark:text-sky-300 hover:underline"
          >
            {isSignUp ? "Sign in" : "Create account"}
          </Link>
        </p>
        <p className="text-xs text-center text-slate-500 dark:text-slate-400">
          This login is for the application only. Never enter your broker password or trading PIN here.
        </p>
      </section>
    </main>
  );
}
