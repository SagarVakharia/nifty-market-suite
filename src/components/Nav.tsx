"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const NAV_ITEMS = [
  { href: "/", label: "Portfolio (/)" },
  { href: "/global", label: "Global & FX (/global)" },
  { href: "/btst", label: "BTST & GIFT Nifty (/btst)" },
  { href: "/research", label: "Daily Research (/research)" },
  { href: "/sectors", label: "Sector Mix (/sectors)" },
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
    <header className="mb-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
              </svg>
            </span>
            <h1 className="text-xl font-bold tracking-tight text-white">Nifty &amp; Portfolio Suite</h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-950/90 text-indigo-300 border border-indigo-500/30">
              5 Pages · Next.js + Node.js
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1.5 tabular-nums">
            Route: <span className="text-slate-200 font-medium">{pathname}</span> · IST:{" "}
            <span className="text-slate-200">{istTime || "—"}</span>
          </p>
        </div>
      </div>

      <nav
        aria-label="Primary Navigation"
        className="bg-[#0b1220] border border-slate-800/90 rounded-xl p-1.5 flex flex-wrap items-center gap-1.5 shadow-lg shadow-black/20"
      >
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition ${
                active
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-900/50"
                  : "text-slate-300 hover:text-white hover:bg-slate-800/70"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
