"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Line } from "react-chartjs-2";
import { ensureChartsRegistered } from "@/components/ChartRegistry";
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
    <div className="space-y-8">
      {/* Live Status & Manual Refresh Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#0b1220] border border-slate-200 dark:border-slate-800/90 rounded-2xl px-5 py-3.5 shadow-sm dark:shadow-lg dark:shadow-black/20">
        <div className="flex items-center gap-3 flex-wrap text-xs sm:text-sm">
          <span
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full font-semibold border ${
              dataSource === "live"
                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/40"
                : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/40"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                dataSource === "live" ? "bg-emerald-500 dark:bg-emerald-400 animate-pulse" : "bg-amber-500 dark:bg-amber-400"
              }`}
            />
            {dataSource === "live"
              ? `Live Market Feed (${liveCount}/${stocks.length} stocks)`
              : "Snapshot Fallback"}
          </span>
          <span className="text-slate-600 dark:text-slate-400 tabular-nums">
            Updated: <strong className="text-slate-900 dark:text-slate-200">{lastUpdated}</strong> · Auto-refreshes every 60s
          </span>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => loadPortfolio(true)}
          className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition"
        >
          {refreshing ? "Refreshing..." : "Refresh Now"}
        </button>
      </div>

      {/* Compact Global Pulse & USD/INR Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {pulseCards.map((c) => {
          const up = c.data.pct1D >= 0;
          return (
            <div key={c.name} className="bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-4 sm:p-5 space-y-1.5 shadow-sm dark:shadow-md dark:shadow-black/20">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>
                  {c.flag} {c.name}
                </span>
                <span>{c.data.date}</span>
              </div>
              <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {c.data.price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div
                className={`text-xs font-semibold tabular-nums ${
                  up ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {fmtPct(c.data.pct1D)} ({c.data.change1D >= 0 ? "+" : ""}
                {c.data.change1D.toFixed(2)})
              </div>
            </div>
          );
        })}

        <div className="bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-4 sm:p-5 space-y-1.5 shadow-sm dark:shadow-md dark:shadow-black/20">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>💱 USD / INR</span>
            <span className="capitalize">{usdInr.source}</span>
          </div>
          <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">₹{usdInr.rate.toFixed(2)}</div>
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            1 INR = ${(1 / usdInr.rate).toFixed(4)}
          </div>
        </div>

        <Link
          href="/btst"
          className="text-left bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100/80 dark:hover:bg-indigo-950/80 rounded-2xl border border-indigo-200 dark:border-indigo-500/40 p-4 sm:p-5 space-y-1.5 transition shadow-sm dark:shadow-md dark:shadow-black/20"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            <span>🇮🇳 Nifty 50</span>
            <span>BTST →</span>
          </div>
          <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
            {pulse.nifty.price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div
            className={`text-xs font-semibold tabular-nums ${
              pulse.nifty.pct1D >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {fmtPct(pulse.nifty.pct1D)} · VIX {pulse.vix.price.toFixed(2)}
          </div>
        </Link>
      </section>

      {/* What Moved Most + Upcoming Earnings & Events */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-6 lg:col-span-2 shadow-sm dark:shadow-lg dark:shadow-black/20">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              What Moved Most
            </h2>
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800 p-1 rounded-xl text-xs sm:text-sm">
              <button
                type="button"
                onClick={() => setMoverMode("1m")}
                className={`px-3.5 py-1.5 rounded-lg font-semibold transition ${
                  moverMode === "1m"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                1-Month
              </button>
              <button
                type="button"
                onClick={() => setMoverMode("1d")}
                className={`px-3.5 py-1.5 rounded-lg font-semibold transition ${
                  moverMode === "1d"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                1-Day ({dates.at(-1) ?? "Latest"})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 sm:p-5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/30 space-y-3">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide">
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

            <div className="p-4 sm:p-5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 space-y-3">
              <div className="text-xs font-semibold text-rose-700 dark:text-rose-400 uppercase tracking-wide">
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

        <div className="bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-6 shadow-sm dark:shadow-lg dark:shadow-black/20">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-4">
            Upcoming Earnings &amp; Events
          </h2>
          <div className="space-y-3.5 text-sm">
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-amber-800 dark:text-amber-300">Q3 FY27 Earnings Cycle</span>
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400">Jan–Feb 2027</span>
              </div>
              <p className="text-xs sm:text-sm text-amber-900/80 dark:text-amber-200/80 mt-1 leading-relaxed">
                Q2 FY27 results wrapped in Oct–Nov 2026. Next: <span className="font-semibold">NMDC</span> est. Feb 8–9, 2027.
              </p>
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <li className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/80">
                <span><strong className="text-slate-900 dark:text-white">HINDZINC</strong> · CDSL e-Voting</span>
                <span className="font-medium text-slate-500 dark:text-slate-400">Closes Dec 3, 2026</span>
              </li>
              <li className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/80">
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
      </section>

      {/* Portfolio Holdings Filter & Grid */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Portfolio Holdings ({stocks.length} Stocks)
            </h2>
            <span className="px-3 py-1 rounded-full text-xs sm:text-sm font-medium bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
              1M Series · Through {dates.at(-1) ?? "Latest"}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter ticker or company..."
              className="px-4 py-2 text-sm bg-white dark:bg-[#0b1220] border border-slate-300 dark:border-slate-700/80 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full sm:w-64"
            />
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="px-4 py-2 text-sm bg-white dark:bg-[#0b1220] border border-slate-300 dark:border-slate-700/80 rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="m1_desc">Sort: 1M % (High → Low)</option>
              <option value="m1_asc">Sort: 1M % (Low → High)</option>
              <option value="d1_desc">Sort: 1D % (High → Low)</option>
              <option value="div_desc">Sort: Dividend Yield</option>
              <option value="name_asc">Sort: Ticker (A → Z)</option>
            </select>
          </div>
        </div>

        {/* Sector Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {sectors.map((sec) => {
            const active = sec === activeSector;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => setActiveSector(sec)}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-white dark:bg-[#0b1220] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white"
                }`}
              >
                {sec}
              </button>
            );
          })}
        </div>

        {filteredStocks.length === 0 ? (
          <div className="text-center py-14 bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-sm">
            No matching stocks found. Try clearing your search or selecting &ldquo;All&rdquo; sectors.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredStocks.map((s) => {
              const up1M = s.pct1M >= 0;
              const up1D = s.pct1D >= 0;
              const stroke = up1M ? "#10b981" : "#f43f5e";
              const fill = up1M ? "rgba(16, 185, 129, 0.14)" : "rgba(244, 63, 94, 0.14)";
              const chartLabels =
                s.series.length === dates.length
                  ? dates
                  : s.series.map((_, i) => dates[i] ?? `D${i + 1}`);

              return (
                <article
                  key={s.ticker}
                  className="min-w-0 bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 hover:border-slate-300 dark:hover:border-slate-700 p-5 sm:p-6 flex flex-col justify-between transition shadow-sm dark:shadow-lg dark:shadow-black/25"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">{s.ticker}</h3>
                          <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {s.exchange}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">{s.name}</p>
                      </div>

                      <div className="text-right">
                        <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">{fmtPrice(s.price)}</div>
                        <div
                          className={`text-xs sm:text-sm font-medium tabular-nums mt-0.5 ${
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
                        <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                          {s.sector}
                        </span>
                        <span className="text-xs text-slate-500">via {s.source}</span>
                      </div>
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-lg border tabular-nums ${
                          up1M
                            ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30"
                            : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/30"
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
                              borderWidth: 2,
                              fill: true,
                              tension: 0.25,
                              pointRadius: 0,
                              pointHoverRadius: 4,
                            },
                          ],
                        }}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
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
                                color: isDark ? "#64748b" : "#475569",
                              },
                              grid: {
                                color: isDark ? "rgba(30, 41, 59, 0.5)" : "rgba(148, 163, 184, 0.25)",
                              },
                            },
                          },
                        }}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-3 mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-800/80 text-xs sm:text-sm">
                      <div>
                        <span className="text-slate-500 text-xs block mb-0.5">P/E</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">{s.pe.toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-xs block mb-0.5">Div Yield</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                          {s.divYield !== null ? `${s.divYield.toFixed(2)}%` : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-xs block mb-0.5">52W Range</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                          ₹{s.low52.toFixed(0)}–{s.high52.toFixed(0)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-800/80 space-y-2">
                    {s.headlines.map((h) => (
                      <a
                        key={h.url}
                        href={h.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-xs sm:text-sm text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 leading-relaxed"
                      >
                        <span className="font-medium text-slate-900 dark:text-slate-200">{h.source}:</span> {h.title} ↗
                      </a>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
