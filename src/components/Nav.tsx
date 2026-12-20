"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatedBarFill, LivePulseDot } from "@/components/MotionPrimitives";
import { useTheme } from "@/components/ThemeProvider";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

interface NavItem {
  href: string;
  label: string;
  section: string;
  badge?: string;
  icon: (active: boolean) => React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Portfolio",
    section: "DASHBOARD",
    badge: "12",
    icon: () => (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    href: "/global",
    label: "Global & FX",
    section: "DASHBOARD",
    icon: () => (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="9" />
        <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </svg>
    ),
  },
  {
    href: "/btst",
    label: "BTST & GIFT Nifty",
    section: "TRADING DESK",
    badge: "Live",
    icon: () => (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
      </svg>
    ),
  },
  {
    href: "/research",
    label: "Daily Research",
    section: "TRADING DESK",
    badge: "6",
    icon: () => (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 3v18h18" />
        <path d="m19 9-5 5-4-4-3 3" />
      </svg>
    ),
  },
  {
    href: "/sectors",
    label: "Sector Mix",
    section: "ALLOCATION",
    badge: "7",
    icon: () => (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
        <path d="M22 12A10 10 0 0 0 12 2v10z" />
      </svg>
    ),
  },
  {
    href: "/account",
    label: "My Account",
    section: "ACCOUNT",
    icon: () => (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="8" r="4" />
        <path d="M5 21a7 7 0 0 1 14 0" />
      </svg>
    ),
  },
];

function getIstClockAndProgress(): { clock: string; sessionLabel: string; pct: number } {
  const now = new Date();
  const clock =
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(now) + " IST";

  const istParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(now);

  const hh = Number(istParts.find((p) => p.type === "hour")?.value ?? 0);
  const mm = Number(istParts.find((p) => p.type === "minute")?.value ?? 0);
  const day = istParts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const mins = hh * 60 + mm;
  const openMins = 9 * 60 + 15;
  const closeMins = 15 * 60 + 30;
  const isWeekday = !["Sat", "Sun"].includes(day);

  if (isWeekday && mins >= openMins && mins <= closeMins) {
    const pct = Math.round(((mins - openMins) / (closeMins - openMins)) * 100);
    return { clock, sessionLabel: "NSE Live", pct: Math.max(8, pct) };
  }
  if (isWeekday && mins >= 8 * 60 + 45 && mins < openMins) {
    return { clock, sessionLabel: "Pre-Open", pct: 12 };
  }
  return { clock, sessionLabel: "After-Hours", pct: 100 };
}

export function SidebarNav() {
  const pathname = usePathname() || "/";
  const [status, setStatus] = useState<{ clock: string; sessionLabel: string; pct: number }>({
    clock: "—",
    sessionLabel: "NSE Feed",
    pct: 68,
  });

  useEffect(() => {
    setStatus(getIstClockAndProgress());
    const id = setInterval(() => setStatus(getIstClockAndProgress()), 1000);
    return () => clearInterval(id);
  }, []);

  const sections = ["DASHBOARD", "TRADING DESK", "ALLOCATION"];

  return (
    <aside
      aria-label="Workspace Sidebar"
      className="hidden lg:flex lg:w-[254px] shrink-0 glass-sidebar rounded-[24px] p-4 flex-col justify-between text-white lg:sticky lg:top-5 lg:h-[calc(100vh-2.5rem)]"
    >
      <div className="space-y-5 overflow-y-auto pr-0.5">
        {/* Brand Block */}
        <Link href="/" className="flex items-center gap-3 px-1.5 py-1 group">
          <motion.span
            whileHover={{ rotate: 10, scale: 1.06 }}
            transition={{ type: "spring", stiffness: 360, damping: 18 }}
            className="w-10 h-10 rounded-full bg-white/15 border border-white/25 flex items-center justify-center shadow-inner shrink-0"
          >
            <svg className="w-5 h-5 text-cyan-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z" />
            </svg>
          </motion.span>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-white truncate group-hover:text-cyan-100 transition">
              Nifty Suite
            </div>
            <div className="text-[11px] text-cyan-100/70 truncate">Control center</div>
          </div>
        </Link>

        {/* Grouped Navigation Sections */}
        <nav aria-label="Primary Navigation" className="space-y-4">
          {sections.map((section) => {
            const items = NAV_ITEMS.filter((i) => i.section === section);
            return (
              <div key={section} className="space-y-1.5">
                <div className="px-2.5 text-[10px] font-semibold tracking-[0.12em] uppercase text-cyan-100/50">
                  {section}
                </div>
                <div className="space-y-1">
                  {items.map((item) => {
                    const active =
                      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`relative flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition ${
                          active
                            ? "text-white font-semibold"
                            : "text-cyan-50/80 hover:text-white hover:bg-white/10"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="sidebar-active-pill"
                            transition={{ type: "spring", stiffness: 380, damping: 32 }}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#0ea5e9] to-[#00b8ff] shadow-[0_6px_18px_-4px_rgba(0,184,255,0.65)] border border-white/25"
                          />
                        )}
                        <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                          {item.icon(active)}
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge && (
                          <span
                            className={`relative z-10 px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums ${
                              active
                                ? "bg-white/25 text-white"
                                : "bg-white/12 text-cyan-100/85"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Bottom Session Card (matches Code XII plan meter) */}
      <div className="mt-4 rounded-2xl bg-white/10 border border-white/15 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-white flex items-center gap-1.5">
            <LivePulseDot color="emerald" />
            {status.sessionLabel}
          </span>
          <span className="text-[11px] text-cyan-100/75 tabular-nums">{status.pct}%</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
          <AnimatedBarFill pct={status.pct} className="h-full rounded-full bg-white" />
        </div>
        <div className="text-[11px] text-cyan-100/80 tabular-nums truncate">
          {status.clock}
        </div>
      </div>
    </aside>
  );
}

export function TopGlassBar() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const prefersReducedMotion = useReducedMotion();
  const [query, setQuery] = useState("");
  const [istTime, setIstTime] = useState("—");
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [showSignOutDialog, setShowSignOutDialog] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const signOutDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const update = () => setIstTime(getIstClockAndProgress().clock);
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) {
      setAuthReady(true);
      return;
    }

    const supabase = createSupabaseBrowserClient();
    let active = true;
    supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (error && error.name !== "AuthSessionMissingError") {
        setAuthMessage("Unable to check your sign-in session.");
      }
      setAccountEmail(data.user?.email ?? null);
      setAuthReady(true);
    }).catch(() => {
      if (!active) return;
      setAuthMessage("Unable to check your sign-in session.");
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccountEmail(session?.user.email ?? null);
      setAuthReady(true);
      setAuthMessage(null);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const dialog = signOutDialogRef.current;
    if (showSignOutDialog && dialog && !dialog.open) dialog.showModal();
  }, [showSignOutDialog]);

  const handleSignOut = async () => {
    setSigningOut(true);
    setSignOutError(null);
    setAuthMessage(null);
    try {
      const { error } = await createSupabaseBrowserClient().auth.signOut();
      if (error) {
        setSignOutError(error.message);
        return;
      }
      setAccountEmail(null);
      setShowSignOutDialog(false);
      router.replace("/login");
      router.refresh();
    } catch {
      setSignOutError("Unable to sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  };

  const closeSignOutDialog = () => {
    if (signingOut) return;
    setSignOutError(null);
    setShowSignOutDialog(false);
  };

  const handleQuickJump = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim().toLowerCase();
    if (!q) return;
    if (q.includes("btst") || q.includes("gift") || q.includes("nifty")) {
      router.push("/btst");
      return;
    }
    if (q.includes("global") || q.includes("fx") || q.includes("usd") || q.includes("dax")) {
      router.push("/global");
      return;
    }
    if (q.includes("research") || q.includes("swing") || q.includes("telegram") || q.includes("alert")) {
      router.push("/research");
      return;
    }
    if (q.includes("sector") || q.includes("mix")) {
      router.push("/sectors");
      return;
    }
    if (pathname === "/") {
      window.dispatchEvent(new CustomEvent("nifty-quick-search", { detail: query.trim() }));
    } else {
      router.push(`/?q=${encodeURIComponent(query.trim())}`);
    }
  };

  return (
    <header className="space-y-3 w-full min-w-0">
      <div className="glass-topbar rounded-[22px] px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-white w-full min-w-0">
        {/* Search / Quick Jump */}
        <form
          onSubmit={handleQuickJump}
          className="flex items-center gap-2 min-w-0 w-full sm:w-auto sm:flex-1 max-w-md bg-white/12 hover:bg-white/16 border border-white/18 rounded-full px-3 sm:px-3.5 py-1.5 transition focus-within:border-cyan-300/70 focus-within:bg-white/18"
        >
          <svg
            className="w-4 h-4 text-cyan-100/75 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              if (pathname === "/") {
                window.dispatchEvent(new CustomEvent("nifty-quick-search", { detail: val }));
              }
            }}
            placeholder="Search tickers, sectors, BTST, global cues..."
            aria-label="Search tickers, sectors, or jump to page"
            className="w-full bg-transparent text-xs sm:text-sm text-white placeholder:text-cyan-100/65 focus:outline-none"
          />
          <button
            type="submit"
            className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/15 text-cyan-50/85 hover:bg-white/25 transition shrink-0"
          >
            ↵
          </button>
        </form>

        {/* Right Utility Orbs (Rainbow Theme Toggle + Alerts + Owner Pill) */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <span className="hidden xl:inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-white/10 border border-white/15 text-cyan-50 tabular-nums">
            <LivePulseDot color="emerald" />
            {istTime}
          </span>

          {/* Signature Rainbow Orb Theme Switcher */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            whileHover={{ scale: 1.04 }}
            onClick={toggleTheme}
            aria-label={`Switch to ${isDark ? "Aqua Light Glass" : "Abyssal Dark Glass"} theme`}
            title={`Switch to ${isDark ? "Aqua Light Glass" : "Abyssal Dark Glass"} theme`}
            className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white/14 hover:bg-white/22 border border-white/20 text-xs font-semibold text-white transition"
          >
            <span
              aria-hidden="true"
              className="w-6 h-6 rounded-full shadow-sm border border-white/40 shrink-0"
              style={{
                background: isDark
                  ? "conic-gradient(from 180deg, #0ea5e9, #312e81, #06b6d4, #0ea5e9)"
                  : "conic-gradient(from 0deg, #38bdf8, #34d399, #fbbf24, #fb7185, #a78bfa, #38bdf8)",
              }}
            />
            <span className="hidden sm:inline">{isDark ? "Dark Glass" : "Aqua Glass"}</span>
            <span aria-hidden="true" className="text-xs sm:hidden">
              {isDark ? "🌙" : "☀️"}
            </span>
          </motion.button>

          {/* Telegram Alert Shortcut Pill */}
          <Link
            href="/research"
            title="Daily Telegram Alerts & Swing Sheet"
            className="relative w-9 h-9 rounded-full bg-white/95 hover:bg-white text-slate-900 flex items-center justify-center shadow-sm transition shrink-0"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
          </Link>

          <div className="flex items-center gap-1.5">
            <Link
              href="/account"
              title={accountEmail ? `Signed in as ${accountEmail}` : "Sign in or manage your account"}
              className="flex min-w-0 items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-white/12 hover:bg-white/20 border border-white/18 transition"
            >
              <span className="w-7 h-7 rounded-full bg-gradient-to-br from-sky-400 to-cyan-300 text-slate-950 font-bold text-[10px] flex items-center justify-center shadow-sm shrink-0">
                {accountEmail ? accountEmail.slice(0, 2).toUpperCase() : "👤"}
              </span>
              <span className="leading-tight min-w-0">
                <span className="block text-xs font-semibold text-white max-w-28 truncate">
                  {accountEmail ?? (authReady ? "Sign in" : "Account")}
                </span>
                <span className="block text-[10px] text-cyan-100/75">
                  {accountEmail ? "Signed in" : "My Account"}
                </span>
              </span>
            </Link>
            {accountEmail && (
              <button
                type="button"
                onClick={() => {
                  setSignOutError(null);
                  setShowSignOutDialog(true);
                }}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-full bg-white/12 hover:bg-white/20 border border-white/18 px-2.5 py-2 text-[11px] font-semibold text-white transition disabled:opacity-50"
              >
                Sign out
              </button>
            )}
          </div>
          {authMessage && (
            <span role="status" title={authMessage} className="max-w-32 truncate text-[10px] text-rose-100">
              {authMessage}
            </span>
          )}
        </div>
      </div>

      <nav aria-label="Workspace tabs" className="hidden lg:flex glass-topbar rounded-2xl p-1.5 gap-2 w-fit">
        {[
          { href: "/", label: "Portfolio" },
          { href: "/account", label: "My Account" },
        ].map((tab) => {
          const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`relative rounded-xl px-5 py-2 text-xs font-semibold transition ${
                active ? "text-white" : "text-cyan-50/80 hover:bg-white/10 hover:text-white"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="desktop-workspace-tab"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-xl glass-cta-dark"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Mobile & Tablet Symmetrical Glass Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden glass-topbar rounded-2xl p-2 w-full min-w-0"
      >
        <div className="grid [grid-template-columns:repeat(2,minmax(0,1fr))] sm:[grid-template-columns:repeat(3,minmax(0,1fr))] gap-2">
          {NAV_ITEMS.map((item, idx) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const isFeaturedSpan = idx === 0 ? "col-span-2 sm:col-span-1" : "";
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative min-w-0 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border transition ${isFeaturedSpan} ${
                  active
                    ? "text-white border-cyan-300/60"
                    : "bg-white/10 text-cyan-50/85 border-white/15 hover:bg-white/20 hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-active-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#0ea5e9] to-[#00b8ff] shadow-md shadow-sky-900/40"
                  />
                )}
                <span className="relative z-10 shrink-0">{item.icon(active)}</span>
                <span className="relative z-10 truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <dialog
        ref={signOutDialogRef}
        className="glass-confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sign-out-dialog-title"
        aria-describedby="sign-out-dialog-description"
        onCancel={(event) => {
          event.preventDefault();
          closeSignOutDialog();
        }}
        onClose={() => setShowSignOutDialog(false)}
      >
        <AnimatePresence
          onExitComplete={() => {
            const dialog = signOutDialogRef.current;
            if (!showSignOutDialog && dialog?.open) dialog.close();
          }}
        >
          {showSignOutDialog && (
            <motion.div
              key="sign-out-dialog"
              className="fixed inset-0 grid place-items-center overflow-y-auto p-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              onClick={closeSignOutDialog}
            >
              <motion.section
                initial={{ opacity: 0, y: 22, scale: 0.92, rotateX: 7 }}
                animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
                exit={{ opacity: 0, y: 10, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 340, damping: 28, mass: 0.8 }}
                onClick={(event) => event.stopPropagation()}
                className="glass-card relative w-full max-w-md overflow-hidden rounded-[28px] p-6 text-slate-900 dark:text-white sm:p-8"
                style={{ transformPerspective: 900 }}
              >
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-cyan-400/25 blur-3xl"
                  animate={
                    prefersReducedMotion
                      ? { opacity: 0.45 }
                      : { scale: [0.85, 1.12, 0.85], opacity: [0.45, 0.8, 0.45] }
                  }
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 5, repeat: Infinity, ease: "easeInOut" }
                  }
                />
                <div className="relative">
                  <motion.div
                    aria-hidden="true"
                    initial={{ scale: 0.7, rotate: -18 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 360, damping: 20, delay: 0.06 }}
                    className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-700 shadow-[0_8px_24px_-12px_rgba(14,165,233,0.8)] dark:text-cyan-200"
                  >
                    <svg
                      className="h-7 w-7"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M10 17l5-5-5-5" />
                      <path d="M15 12H3" />
                      <path d="M12 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />
                    </svg>
                  </motion.div>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-300">
                    Session control
                  </p>
                  <h2 id="sign-out-dialog-title" className="text-xl font-bold sm:text-2xl">
                    Sign out of your account?
                  </h2>
                  <p id="sign-out-dialog-description" className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    You’ll leave this workspace and need to sign in again to view your portfolio.
                  </p>
                  {signOutError && (
                    <p className="mt-4 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-800 dark:text-rose-200" role="alert">
                      {signOutError}
                    </p>
                  )}
                  <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      autoFocus
                      disabled={signingOut}
                      onClick={closeSignOutDialog}
                      className="glass-subcard rounded-full px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-white/80 disabled:opacity-50 dark:text-slate-100 dark:hover:bg-slate-800/80"
                    >
                      Stay signed in
                    </button>
                    <button
                      type="button"
                      disabled={signingOut}
                      onClick={() => void handleSignOut()}
                      className="rounded-full border border-rose-400/30 bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_-12px_rgba(225,29,72,0.9)] transition hover:bg-rose-500 disabled:opacity-50"
                    >
                      {signingOut ? "Signing out…" : "Sign out"}
                    </button>
                  </div>
                </div>
              </motion.section>
            </motion.div>
          )}
        </AnimatePresence>
      </dialog>
    </header>
  );
}
