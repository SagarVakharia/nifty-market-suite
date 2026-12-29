"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setStatus("Enter a valid email address.");
      return;
    }
    if (!supabaseConfigured) {
      setStatus("Password recovery is unavailable. The site administrator must configure Supabase.");
      return;
    }

    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail }),
      });
      const result = (await response.json()) as { error?: unknown; message?: unknown };
      if (!response.ok) {
        setStatus(
          typeof result.error === "string"
            ? result.error
            : "Unable to send a reset email right now. Check your email settings or try again later."
        );
        return;
      }
      setStatus(
        typeof result.message === "string"
          ? result.message
          : "If an account exists for that email, a password-reset link will be sent. Check your inbox and spam folder."
      );
    } catch {
      setStatus("Unable to reach the password recovery service. Please try again later.");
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
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Forgot password?</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Enter your app account email and we’ll send a secure password-reset link.
          </p>
        </header>

        <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Email</span>
            <input
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full px-4 py-3 rounded-xl glass-pill-track text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="glass-cta-dark w-full px-4 py-3 rounded-full text-sm font-semibold disabled:opacity-50"
          >
            {busy ? "Sending…" : "Send reset link"}
          </button>
        </form>

        {status && (
          <p className="glass-subcard rounded-xl px-4 py-3 text-sm text-slate-800 dark:text-slate-100" role="status">
            {status}
          </p>
        )}

        <p className="text-sm text-center text-slate-600 dark:text-slate-300">
          Remembered it?{" "}
          <Link href="/login" className="font-semibold text-sky-700 dark:text-sky-300 hover:underline">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const [supabase, setSupabase] = useState<ReturnType<typeof createSupabaseBrowserClient> | null>(null);
  const [checkingLink, setCheckingLink] = useState(true);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [resetComplete, setResetComplete] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured) {
      setStatus("Password recovery is unavailable. The site administrator must configure Supabase.");
      setCheckingLink(false);
      return;
    }

    let active = true;
    const client = createSupabaseBrowserClient();
    setSupabase(client);
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (active && event === "PASSWORD_RECOVERY" && session) {
        setRecoveryReady(true);
        setStatus(null);
        setCheckingLink(false);
      }
    });

    void client.auth
      .getSession()
      .then(({ data: sessionData, error }) => {
        if (!active) return;
        if (sessionData.session) {
          setRecoveryReady(true);
          setStatus(null);
        } else {
          setStatus(
            error
              ? "Unable to verify this reset link. Request a new one."
              : "This reset link is invalid or expired. Request a new one."
          );
        }
        setCheckingLink(false);
      })
      .catch(() => {
        if (!active) return;
        setStatus("Unable to verify this reset link. Request a new one.");
        setCheckingLink(false);
      });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [supabase]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!recoveryReady || !supabase) {
      setStatus("This reset link is invalid or expired. Request a new one.");
      return;
    }
    if (password.length < 8) {
      setStatus("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setStatus("The passwords do not match.");
      return;
    }

    setBusy(true);
    setStatus(null);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setStatus(error.message);
        return;
      }

      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        setStatus("Password updated. Sign out, then sign in with your new password.");
        setRecoveryReady(false);
        setResetComplete(true);
        return;
      }
      router.replace("/login?password-reset=1");
      router.refresh();
    } catch {
      setStatus("Unable to update your password. Request a new reset link and try again.");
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
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Set a new password</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Choose a new password for your app account.
          </p>
        </header>

        {checkingLink ? (
          <p className="text-sm text-slate-600 dark:text-slate-300" role="status">
            Verifying your reset link…
          </p>
        ) : resetComplete ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-700 dark:text-slate-200" role="status">{status}</p>
            <Link
              href="/login"
              className="glass-cta-dark inline-flex justify-center w-full px-4 py-3 rounded-full text-sm font-semibold"
            >
              Continue to sign in
            </Link>
          </div>
        ) : recoveryReady ? (
          <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">New password</span>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full pl-4 pr-11 py-3 rounded-xl glass-pill-track text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide new password" : "Show new password"}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-2 flex items-center justify-center px-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition"
                >
                  {showPassword ? "🙈" : "👁"}
                </button>
              </div>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Confirm new password</span>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="w-full pl-4 pr-11 py-3 rounded-xl glass-pill-track text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? "Hide confirmed password" : "Show confirmed password"}
                  aria-pressed={showConfirmPassword}
                  className="absolute inset-y-0 right-2 flex items-center justify-center px-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition"
                >
                  {showConfirmPassword ? "🙈" : "👁"}
                </button>
              </div>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="glass-cta-dark w-full px-4 py-3 rounded-full text-sm font-semibold disabled:opacity-50"
            >
              {busy ? "Updating…" : "Update password"}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-rose-700 dark:text-rose-300" role="alert">
              {status || "This reset link is invalid or expired. Request a new one."}
            </p>
            <Link
              href="/forgot-password"
              className="glass-cta-dark inline-flex justify-center w-full px-4 py-3 rounded-full text-sm font-semibold"
            >
              Request another reset link
            </Link>
          </div>
        )}

        {status && recoveryReady && (
          <p className="glass-subcard rounded-xl px-4 py-3 text-sm text-slate-800 dark:text-slate-100" role="status">
            {status}
          </p>
        )}
      </section>
    </main>
  );
}
