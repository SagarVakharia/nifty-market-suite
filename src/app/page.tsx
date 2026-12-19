"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Line } from "react-chartjs-2";
import { ensureChartsRegistered } from "@/components/ChartRegistry";
import {
  AnimatedNumber,
  LivePulseDot,
  RevealSection,
  TiltCard3D,
} from "@/components/MotionPrimitives";
import { useTheme } from "@/components/ThemeProvider";
import { DATES, STOCKS, type StockItem } from "@/lib/marketData";

ensureChartsRegistered();

type SortKey = "m1_desc" | "m1_asc" | "d1_desc" | "div_desc" | "name_asc";

interface PulseQuote {
  price: number;
  change1D: number;
  pct1D: number;
  date: string;
}

interface PortfolioPayload {
  stocks: StockItem[];
  dates: string[];
  liveCount: number;
  totalCount: number;
  source: "live" | "snapshot";
  fetchedAt: string;
  fx: { rate: number; source: string; updatedAt: string };
  pulse: {
    sp500: PulseQuote;
    nasdaq: PulseQuote;
    sti: PulseQuote;
    dax: PulseQuote;
    nifty: PulseQuote;
    vix: { price: number; pct1D: number };
  };
}

function fmtPct(v: number) {
  return `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;
}

function fmtPrice(v: number) {
  return `₹${v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function PortfolioPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [stocks, setStocks] = useState<StockItem[]>(STOCKS);
  const [dates, setDates] = useState<string[]>(DATES);
  const [dataSource, setDataSource] = useState<"live" | "snapshot">("snapshot");
  const [liveCount, setLiveCount] = useState<number>(0);
  const [lastUpdated, setLastUpdated] = useState<string>("Loading live feed...");
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [activeSector, setActiveSector] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("m1_desc");
  const [moverMode, setMoverMode] = useState<"1m" | "1d">("1m");
  const [usdInr, setUsdInr] = useState<{ rate: number; source: string }>({
    rate: 92.9955,
    source: "snapshot",
  });
  const [pulse, setPulse] = useState<PortfolioPayload["pulse"]>({
    sp500: { price: 7297.49, change1D: 114.71, pct1D: 1.6, date: "Snapshot" },
    nasdaq: { price: 24129.5, change1D: 543.7, pct1D: 2.31, date: "Snapshot" },
    sti: { price: 4995.23, change1D: 32.59, pct1D: 0.66, date: "Snapshot" },
    dax: { price: 25441.24, change1D: 225.72, pct1D: 0.9, date: "Snapshot" },
    nifty: { price: 25607.2, change1D: -277.0, pct1D: -1.07, date: "Snapshot" },
    vix: { price: 16.55, pct1D: 0 },
  });

  useEffect(() => {
    const initialQ = new URLSearchParams(window.location.search).get("q");
    if (initialQ) setSearchTerm(initialQ);
    const onQuickSearch = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (typeof detail === "string") setSearchTerm(detail);
    };
    window.addEventListener("nifty-quick-search", onQuickSearch);
    return () => window.removeEventListener("nifty-quick-search", onQuickSearch);
  }, []);

  const loadPortfolio = useCallback(async (force = false) => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/portfolio${force ? "?refresh=1" : ""}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data: PortfolioPayload = await res.json();
      if (Array.isArray(data.stocks) && data.stocks.length > 0) {
        setStocks(data.stocks);
      }
      if (Array.isArray(data.dates) && data.dates.length >= 2) {
        setDates(data.dates);
      }
      if (data.fx?.rate) {
        setUsdInr({ rate: data.fx.rate, source: data.fx.source });
      }
      if (data.pulse) {
        setPulse(data.pulse);
      }
      setDataSource(data.source);
      setLiveCount(data.liveCount ?? 0);
      setLastUpdated(
        new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        }).format(new Date(data.fetchedAt || Date.now())) + " IST"
      );
    } catch {
      setLastUpdated("Snapshot fallback");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPortfolio(false);
    const id = setInterval(() => loadPortfolio(false), 60_000);
    return () => clearInterval(id);
  }, [loadPortfolio]);

  const sectors = useMemo(
    () => ["All", ...Array.from(new Set(stocks.map((s) => s.sector)))],
    [stocks]
  );

  const movers = useMemo(() => {
    const sorted = [...stocks].sort((a, b) =>
      moverMode === "1m" ? b.pct1M - a.pct1M : b.pct1D - a.pct1D
    );
    return {
      topGainer: sorted[0],
      runnerGainer: sorted[1],
      topLoser: sorted[sorted.length - 1],
      runnerLoser: sorted[sorted.length - 2],
    };
  }, [stocks, moverMode]);

  const filteredStocks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = stocks.filter((s) => {
      const matchesSector = activeSector === "All" || s.sector === activeSector;
      const matchesSearch =
        !q ||
        s.ticker.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.sector.toLowerCase().includes(q);
      return matchesSector && matchesSearch;
    });

    return [...list].sort((a, b) => {
      if (sortKey === "m1_desc") return b.pct1M - a.pct1M;
      if (sortKey === "m1_asc") return a.pct1M - b.pct1M;
      if (sortKey === "d1_desc") return b.pct1D - a.pct1D;
      if (sortKey === "div_desc") return (b.divYield ?? -1) - (a.divYield ?? -1);
      return a.ticker.localeCompare(b.ticker);
    });
  }, [stocks, activeSector, searchTerm, sortKey]);

  const getMoverVal = (s: StockItem) => (moverMode === "1m" ? s.pct1M : s.pct1D);

  const pulseCards = [
    { flag: "🇺🇸", name: "S&P 500", data: pulse.sp500 },
    { flag: "🇺🇸", name: "Nasdaq", data: pulse.nasdaq },
    { flag: "🇸🇬", name: "STI (SGX)", data: pulse.sti },
    { flag: "🇩🇪", name: "DAX", data: pulse.dax },
  ];

  return (
    <div className="space-y-6">
      {/* Code-XII Page Title Header + Action Pills */}
      <motion.div
        initial={{ y: 8 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Portfolio Overview
            </h1>
            <span
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${
                dataSource === "live"
                  ? "bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 border-emerald-500/30"
                  : "bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-500/30"
              }`}
            >
              <LivePulseDot color={dataSource === "live" ? "emerald" : "amber"} />
              {dataSource === "live"
                ? `Live (${liveCount}/${stocks.length} stocks)`
                : "Snapshot"}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-800/80 dark:text-cyan-100/75 mt-1 tabular-nums">
            Live NSE/BSE telemetry · Updated <strong className="text-slate-950 dark:text-white">{lastUpdated}</strong> · Auto-syncs every 60s
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/btst"
            className="glass-subcard px-4 py-2 rounded-full text-xs sm:text-sm font-semibold text-slate-900 dark:text-white hover:bg-white/80 dark:hover:bg-slate-800/80 transition"
          >
            ⚡ BTST Signals
          </Link>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            whileHover={{ scale: 1.02 }}
            disabled={refreshing}
            onClick={() => loadPortfolio(true)}
            className="glass-cta-dark px-4 py-2 rounded-full text-xs sm:text-sm font-semibold disabled:opacity-50 transition"
          >
            {refreshing ? "Refreshing..." : "↻ Refresh Live"}
          </motion.button>
        </div>
      </motion.div>

      {/* Bento Row 1: 6 Animated Ice-Glass Pulse KPI Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
        {pulseCards.map((c, idx) => {
          const up = c.data.pct1D >= 0;
          return (
            <TiltCard3D
              key={c.name}
              delay={idx * 0.045}
              maxTilt={6}
              glow={up ? "emerald" : "rose"}
              className="h-full glass-card rounded-[20px] p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="w-8 h-8 rounded-full glass-subcard flex items-center justify-center text-sm shadow-sm">
                  {c.flag}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                    up
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                  }`}
                >
                  {fmtPct(c.data.pct1D)}
                </span>
              </div>
              <div>
                <div className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  <AnimatedNumber value={c.data.price} decimals={2} />
                </div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                  {c.name}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {c.data.date} · {c.data.change1D >= 0 ? "+" : ""}
                  {c.data.change1D.toFixed(2)}
                </div>
              </div>
            </TiltCard3D>
          );
        })}

        <TiltCard3D
          delay={0.18}
          maxTilt={6}
          glow="cyan"
          className="h-full glass-card rounded-[20px] p-4 sm:p-5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="w-8 h-8 rounded-full glass-subcard flex items-center justify-center text-sm shadow-sm">
              💱
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/15 text-sky-800 dark:text-sky-300 capitalize">
              {usdInr.source}
            </span>
          </div>
          <div>
            <div className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              <AnimatedNumber value={usdInr.rate} decimals={2} prefix="₹" />
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
              USD / INR
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              1 INR = ${(1 / usdInr.rate).toFixed(4)}
            </div>
          </div>
        </TiltCard3D>

        <TiltCard3D
          delay={0.22}
          maxTilt={6}
          glow="cyan"
          className="h-full glass-card rounded-[20px] p-4 sm:p-5 ring-1 ring-sky-400/50 dark:ring-sky-400/30"
        >
          <Link href="/btst" className="h-full flex flex-col justify-between space-y-2.5 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="w-8 h-8 rounded-full bg-sky-500 text-white flex items-center justify-center text-sm shadow-sm">
                🇮🇳
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                  pulse.nifty.pct1D >= 0
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                }`}
              >
                {fmtPct(pulse.nifty.pct1D)}
              </span>
            </div>
            <div>
              <div className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                <AnimatedNumber value={pulse.nifty.price} decimals={2} />
              </div>
              <div className="text-xs font-semibold text-sky-700 dark:text-sky-300 mt-0.5 flex items-center justify-between">
                <span>Nifty 50</span>
                <span>BTST →</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                India VIX {pulse.vix.price.toFixed(2)}
              </div>
            </div>
          </Link>
        </TiltCard3D>
      </section>

      {/* Bento Row 2: What Moved Most + Upcoming Earnings & Events */}
      <RevealSection delay={0.1} className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="glass-card rounded-[22px] p-5 sm:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                What Moved Most
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Top momentum leaders and decliners in your 12-stock basket
              </p>
            </div>
            <div className="flex items-center gap-1 glass-pill-track p-1 rounded-full text-xs">
              <button
                type="button"
                onClick={() => setMoverMode("1m")}
                className={`relative px-3.5 py-1.5 rounded-full font-semibold transition ${
                  moverMode === "1m"
                    ? "text-white"
                    : "text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                }`}
              >
                {moverMode === "1m" && (
                  <motion.span
                    layoutId="mover-toggle-pill"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                    className="absolute inset-0 rounded-full glass-cta-dark"
                  />
                )}
                <span className="relative z-10">1-Month</span>
              </button>
              <button
                type="button"
                onClick={() => setMoverMode("1d")}
                className={`relative px-3.5 py-1.5 rounded-full font-semibold transition ${
                  moverMode === "1d"
                    ? "text-white"
                    : "text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                }`}
              >
                {moverMode === "1d" && (
                  <motion.span
                    layoutId="mover-toggle-pill"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                    className="absolute inset-0 rounded-full glass-cta-dark"
                  />
                )}
                <span className="relative z-10">1-Day ({dates.at(-1) ?? "Latest"})</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 sm:p-5 rounded-2xl glass-subcard border-emerald-400/40 dark:border-emerald-500/30 space-y-3">
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                Top {moverMode === "1m" ? "1M" : "1D"} Gainers
              </div>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white text-base">{movers.topGainer.ticker}</span>
                    <span className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 ml-2">{fmtPrice(movers.topGainer.price)}</span>
                  </div>
                  <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {fmtPct(getMoverVal(movers.topGainer))}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {movers.runnerGainer.ticker} · {fmtPrice(movers.runnerGainer.price)}
                  </span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {fmtPct(getMoverVal(movers.runnerGainer))}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl glass-subcard border-rose-400/40 dark:border-rose-500/30 space-y-3">
              <div className="text-xs font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider">
                Top {moverMode === "1m" ? "1M" : "1D"} Decliners
              </div>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white text-base">{movers.topLoser.ticker}</span>
                    <span className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 ml-2">{fmtPrice(movers.topLoser.price)}</span>
                  </div>
                  <span className="text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                    {fmtPct(getMoverVal(movers.topLoser))}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {movers.runnerLoser.ticker} · {fmtPrice(movers.runnerLoser.price)}
                  </span>
                  <span className="font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                    {fmtPct(getMoverVal(movers.runnerLoser))}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="glass-card rounded-[22px] p-5 sm:p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3.5">
            Upcoming Earnings &amp; Events
          </h2>
          <div className="space-y-3 text-sm">
            <div className="p-3.5 rounded-2xl glass-subcard">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-amber-800 dark:text-amber-300">Q3 FY27 Earnings Cycle</span>
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400">Jan–Feb 2027</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                Q2 FY27 results wrapped in Oct–Nov 2026. Next: <span className="font-semibold text-slate-900 dark:text-white">NMDC</span> est. Feb 8–9, 2027.
              </p>
            </div>
            <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
              <li className="flex items-center justify-between py-1.5 border-b border-slate-900/10 dark:border-white/10">
                <span><strong className="text-slate-900 dark:text-white">HINDZINC</strong> · CDSL e-Voting</span>
                <span className="font-medium text-slate-500 dark:text-slate-400">Closes Dec 3, 2026</span>
              </li>
              <li className="flex items-center justify-between py-1.5 border-b border-slate-900/10 dark:border-white/10">
                <span><strong className="text-slate-900 dark:text-white">BAJAJHIND</strong> · EGM</span>
                <span className="font-medium text-slate-500 dark:text-slate-400">Dec 14, 2026</span>
              </li>
              <li className="flex items-center justify-between py-1.5">
                <span><strong className="text-slate-900 dark:text-white">IRBINVIT</strong> · Postal Ballot e-Voting</span>
                <span className="font-medium text-slate-500 dark:text-slate-400">Nov 29–Dec 28</span>
              </li>
            </ul>
          </div>
        </div>
      </RevealSection>

      {/* Portfolio Holdings Filter & Bento Grid */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Portfolio Holdings ({stocks.length} Stocks)
            </h2>
            <span className="px-3 py-1 rounded-full text-xs font-semibold glass-card text-sky-800 dark:text-sky-300">
              1M Series · Through {dates.at(-1) ?? "Latest"}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter ticker or company..."
              className="px-4 py-2 text-sm glass-pill-track rounded-full text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 w-full sm:w-60"
            />
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="px-4 py-2 text-sm glass-pill-track rounded-full text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="m1_desc" className="text-slate-900">Sort: 1M % (High → Low)</option>
              <option value="m1_asc" className="text-slate-900">Sort: 1M % (Low → High)</option>
              <option value="d1_desc" className="text-slate-900">Sort: 1D % (High → Low)</option>
              <option value="div_desc" className="text-slate-900">Sort: Dividend Yield</option>
              <option value="name_asc" className="text-slate-900">Sort: Ticker (A → Z)</option>
            </select>
          </div>
        </div>

        {/* Frosted Segmented Sector Pill Track */}
        <div className="glass-pill-track rounded-2xl sm:rounded-full p-1.5 flex flex-wrap items-center gap-1.5 w-fit max-w-full">
          {sectors.map((sec) => {
            const active = sec === activeSector;
            return (
              <motion.button
                key={sec}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => setActiveSector(sec)}
                className={`relative px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                  active
                    ? "text-white"
                    : "text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sector-filter-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full glass-cta-dark"
                  />
                )}
                <span className="relative z-10">{sec}</span>
              </motion.button>
            );
          })}
        </div>

        {filteredStocks.length === 0 ? (
          <div className="text-center py-14 glass-card rounded-[22px] text-slate-600 dark:text-slate-300 text-sm">
            No matching stocks found. Try clearing your search or selecting &ldquo;All&rdquo; sectors.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredStocks.map((s, idx) => {
              const up1M = s.pct1M >= 0;
              const up1D = s.pct1D >= 0;
              const stroke = up1M ? "#0ea5e9" : "#f43f5e";
              const fill = up1M ? "rgba(14, 165, 233, 0.16)" : "rgba(244, 63, 94, 0.14)";
              const chartLabels =
                s.series.length === dates.length
                  ? dates
                  : s.series.map((_, i) => dates[i] ?? `D${i + 1}`);

              return (
                <TiltCard3D
                  key={s.ticker}
                  as="article"
                  delay={Math.min(idx * 0.04, 0.32)}
                  maxTilt={5}
                  glow={up1M ? "cyan" : "rose"}
                  className="h-full glass-card rounded-[22px] p-5 sm:p-6 transition"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">{s.ticker}</h3>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full glass-subcard text-slate-700 dark:text-slate-300">
                            {s.exchange}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{s.name}</p>
                      </div>

                      <div className="text-right">
                        <div className="text-xl font-bold text-slate-900 dark:text-white">
                          <AnimatedNumber value={s.price} decimals={2} prefix="₹" />
                        </div>
                        <div
                          className={`text-xs font-semibold tabular-nums mt-0.5 ${
                            up1D ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          1D: {s.change1D >= 0 ? "+" : ""}
                          {s.change1D.toFixed(2)} ({fmtPct(s.pct1D)})
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 mt-3.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-800 dark:text-sky-300">
                          {s.sector}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">via {s.source}</span>
                      </div>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums ${
                          up1M
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                        }`}
                      >
                        1M: {fmtPct(s.pct1M)}
                      </span>
                    </div>

                    <div className="relative h-28 mt-4">
                      <Line
                        data={{
                          labels: chartLabels,
                          datasets: [
                            {
                              data: s.series,
                              borderColor: stroke,
                              backgroundColor: fill,
                              borderWidth: 2.25,
                              fill: true,
                              tension: 0.3,
                              pointRadius: 0,
                              pointHoverRadius: 4,
                            },
                          ],
                        }}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          animation: { duration: 700, easing: "easeOutQuart" },
                          plugins: {
                            legend: { display: false },
                            tooltip: {
                              mode: "index",
                              intersect: false,
                              callbacks: {
                                label: (ctx) => ` ₹${Number(ctx.parsed.y).toFixed(2)}`,
                              },
                            },
                          },
                          scales: {
                            x: { display: false },
                            y: {
                              display: true,
                              ticks: {
                                maxTicksLimit: 3,
                                font: { size: 10 },
                                color: isDark ? "#94a3b8" : "#475569",
                              },
                              grid: {
                                color: isDark ? "rgba(125, 211, 252, 0.1)" : "rgba(15, 23, 42, 0.07)",
                              },
                            },
                          },
                        }}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-3 mt-4 pt-3 border-t border-slate-900/10 dark:border-white/10 text-xs sm:text-sm">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] block mb-0.5">P/E</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{s.pe.toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] block mb-0.5">Div Yield</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          {s.divYield !== null ? `${s.divYield.toFixed(2)}%` : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] block mb-0.5">52W Range</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          ₹{s.low52.toFixed(0)}–{s.high52.toFixed(0)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-1.5">
                    {s.headlines.map((h) => (
                      <a
                        key={h.url}
                        href={h.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-xs text-slate-700 dark:text-slate-300 hover:text-sky-700 dark:hover:text-sky-300 leading-relaxed"
                      >
                        <span className="font-semibold text-slate-900 dark:text-white">{h.source}:</span> {h.title} ↗
                      </a>
                    ))}
                  </div>
                </TiltCard3D>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
