"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useTheme } from "@/components/ThemeProvider";

const NAV_ITEMS = [
  { href: "/", label: "Portfolio", icon: "📊" },
  { href: "/global", label: "Global & FX", icon: "🌐" },
  { href: "/btst", label: "BTST & GIFT Nifty", icon: "⚡" },
  { href: "/research", label: "Daily Research", icon: "🔍" },
  { href: "/sectors", label: "Sector Mix", icon: "🧩" },
];

function formatIstNow(): string {
  return (
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(new Date()) + " IST"
  );
}

export function Nav() {
  const pathname = usePathname() || "/";
  const [istTime, setIstTime] = useState<string>("");
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  useEffect(() => {
    setIstTime(formatIstNow());
    const id = setInterval(() => setIstTime(formatIstNow()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="mb-8 sm:mb-10 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-start sm:items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-indigo-500/10 dark:bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5 sm:mt-0">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
              </svg>
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Nifty &amp; Portfolio Suite
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                Live NSE/BSE portfolio analytics, global cues &amp; BTST command center
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium bg-white dark:bg-[#0b1220] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none tabular-nums">
            <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
            {istTime || "—"}
          </span>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
            title={`Switch to ${isDark ? "light" : "dark"} theme`}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-white dark:bg-[#0b1220] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700/90 hover:border-indigo-400 dark:hover:border-indigo-500/60 shadow-sm dark:shadow-none transition"
          >
            <span aria-hidden="true" className="text-sm leading-none">
              {isDark ? "☀️" : "🌙"}
            </span>
            <span>{isDark ? "Light" : "Dark"}</span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Primary Navigation"
        className="bg-white dark:bg-[#0b1220] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-2 sm:p-2.5 shadow-sm dark:shadow-xl dark:shadow-black/30"
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:items-stretch gap-2">
          {NAV_ITEMS.map((item, idx) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const isFeaturedSpan = idx === 0 ? "col-span-2 sm:col-span-1" : "";
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative min-w-0 flex items-center justify-center sm:justify-start lg:justify-center lg:flex-1 gap-1.5 sm:gap-2.5 px-2.5 sm:px-4 py-3 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold tracking-tight border transition ${isFeaturedSpan} ${
                  active
                    ? "bg-indigo-600 text-white border-indigo-500 dark:border-indigo-400/70 shadow-md shadow-indigo-500/20 dark:shadow-lg dark:shadow-indigo-950/70"
                    : "bg-slate-100/90 dark:bg-[#060a14]/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800/90 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/75 dark:hover:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700"
                }`}
              >
                <span aria-hidden="true" className="text-sm sm:text-base leading-none shrink-0">
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-emerald-300 shadow-sm shadow-emerald-400/60 shrink-0 lg:hidden"
                  />
                )}
                {active && (
                  <span
                    aria-hidden="true"
                    className="hidden lg:block absolute inset-x-4 -bottom-[1px] h-0.5 rounded-full bg-indigo-200/90"
                  />
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
