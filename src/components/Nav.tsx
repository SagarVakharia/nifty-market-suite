"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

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

  useEffect(() => {
    setIstTime(formatIstNow());
    const id = setInterval(() => setIstTime(formatIstNow()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="mb-8 sm:mb-10 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
              </svg>
            </span>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Nifty &amp; Portfolio Suite
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Live NSE/BSE portfolio analytics, global cues &amp; BTST command center
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-center">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium bg-[#0b1220] text-slate-300 border border-slate-800 tabular-nums">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            {istTime || "—"}
          </span>
        </div>
      </div>

      <nav
        aria-label="Primary Navigation"
        className="bg-[#0b1220] border border-slate-800/90 rounded-2xl p-2 flex flex-wrap items-center gap-2 shadow-xl shadow-black/25"
      >
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold tracking-tight transition ${
                active
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-950/60 ring-1 ring-indigo-400/40"
                  : "text-slate-300 hover:text-white hover:bg-slate-800/80"
              }`}
            >
              <span aria-hidden="true" className="text-base leading-none">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
