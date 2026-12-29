"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Line } from "react-chartjs-2";
import { ensureChartsRegistered } from "@/components/ChartRegistry";
import {
  AnimatedNumber,
  LivePulseDot,
  RevealSection,
  TiltCard3D,
} from "@/components/MotionPrimitives";
import { useAuth } from "@/components/AuthProvider";
import { useTheme } from "@/components/ThemeProvider";
import {
  cachedJsonFetch,
  invalidateClientApiCache,
  startVisibilityAwareInterval,
} from "@/lib/clientApiCache";
import type { BrokerConnectionStatus, BrokerHolding, BrokerId } from "@/lib/brokerTypes";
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

interface CustomerPortfolio {
  broker: BrokerId;
  label: string;
  holdings: BrokerHolding[];
  error?: string;
}

const BROKER_LABELS: Record<BrokerId, string> = {
  upstox: "Upstox",
  zerodha: "Zerodha Kite",
  dhan: "Dhan",
};

const WATCHLIST_PAGE_SIZE = 9;
const MARKET_WATCHLIST_ENABLED = false;

function fmtPct(v: number) {
  return `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;
}

function fmtPrice(v: number) {
  return `₹${v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function PortfolioPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const { user: authUser, ready: authReady, authError: sharedAuthError } = useAuth();
  const isDark = theme === "dark";
  const [portfolioReady, setPortfolioReady] = useState(false);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const [customerPortfolios, setCustomerPortfolios] = useState<CustomerPortfolio[]>([]);
  const [demoAccount, setDemoAccount] = useState(false);
  const [stocks, setStocks] = useState<StockItem[]>(STOCKS);
  const [dates, setDates] = useState<string[]>(DATES);
  const [dataSource, setDataSource] = useState<"live" | "snapshot">("snapshot");
  const [liveCount, setLiveCount] = useState<number>(0);
  const [lastUpdated, setLastUpdated] = useState<string>("Loading live feed...");
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [activeSector, setActiveSector] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("m1_desc");
  const [watchlistTickers, setWatchlistTickers] = useState<string[]>(() =>
    STOCKS.map((stock) => stock.ticker)
  );
  const [watchlistLoading, setWatchlistLoading] = useState(true);
  const [watchlistSaving, setWatchlistSaving] = useState(false);
  const [watchlistError, setWatchlistError] = useState<string | null>(null);
  const [watchlistAddInput, setWatchlistAddInput] = useState("");
  const [watchlistPage, setWatchlistPage] = useState(1);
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
    if (!authReady) return;
    if (sharedAuthError) {
      setPortfolioError("Unable to verify your sign-in. Please sign in again.");
      setPortfolioReady(true);
      return;
    }
    if (!authUser) {
      router.replace("/account");
      return;
    }

    let active = true;
    const loadCustomerPortfolio = async () => {
      try {
        const connectionData = await cachedJsonFetch<
          { connections: BrokerConnectionStatus[]; demoAccount?: boolean } | { error?: string }
        >("/api/brokers/connections", { ttlMs: 60_000 }).catch((err) => {
          throw err;
        });
        if (!("connections" in connectionData)) {
          throw new Error(
            "error" in connectionData && connectionData.error
              ? connectionData.error
              : "Unable to load your broker connections."
          );
        }

        const activeConnections = connectionData.connections.filter((connection) => connection.connected);
        if (activeConnections.length === 0) {
          router.replace("/account");
          return;
        }

        const portfolios = await Promise.all(
          activeConnections.map(async (connection): Promise<CustomerPortfolio> => {
            try {
              const data = await cachedJsonFetch<{ holdings: BrokerHolding[] } | { error?: string }>(
                `/api/brokers/${connection.broker}/holdings`,
                { ttlMs: 60_000 }
              );
              if (!("holdings" in data)) {
                return {
                  broker: connection.broker,
                  label: BROKER_LABELS[connection.broker],
                  holdings: [],
                  error:
                    "error" in data && data.error
                      ? data.error
                      : "Unable to load this broker's holdings.",
                };
              }
              return {
                broker: connection.broker,
                label: BROKER_LABELS[connection.broker],
                holdings: data.holdings,
              };
            } catch (error) {
              return {
                broker: connection.broker,
                label: BROKER_LABELS[connection.broker],
                holdings: [],
                error:
                  error instanceof Error
                    ? error.message
                    : "Unable to load this broker's holdings.",
              };
            }
          })
        );
        if (!active) return;
        setDemoAccount(connectionData.demoAccount === true);
        setCustomerPortfolios(portfolios);
        setPortfolioReady(true);
      } catch (error) {
        if (!active) return;
        setPortfolioError(
          error instanceof Error ? error.message : "Unable to load your portfolio."
        );
        setPortfolioReady(true);
      }
    };

    loadCustomerPortfolio();
    return () => {
      active = false;
    };
  }, [authReady, authUser, router, sharedAuthError]);

  useEffect(() => {
    if (!MARKET_WATCHLIST_ENABLED) return;
    let active = true;
    const loadWatchlist = async () => {
      try {
        const data = await cachedJsonFetch<{ tickers?: unknown; error?: string }>("/api/watchlist", {
          ttlMs: 60_000,
        });
        if (
          !Array.isArray(data.tickers) ||
          !data.tickers.every((ticker) => typeof ticker === "string")
        ) {
          throw new Error(data.error || "Unable to load your market watchlist.");
        }
        if (active) {
          setWatchlistTickers(data.tickers);
          setWatchlistError(null);
        }
      } catch (error) {
        if (active) {
          setWatchlistError(
            error instanceof Error ? error.message : "Unable to load your market watchlist."
          );
        }
      } finally {
        if (active) setWatchlistLoading(false);
      }
    };

    void loadWatchlist();
    return () => {
      active = false;
    };
  }, []);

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
      const data = await cachedJsonFetch<PortfolioPayload>("/api/portfolio", {
        ttlMs: 25_000,
        force,
      });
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

  const saveWatchlist = useCallback(async (tickers: string[]) => {
    setWatchlistSaving(true);
    setWatchlistError(null);
    try {
      const response = await fetch("/api/watchlist", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tickers }),
      });
      const data = (await response.json()) as { tickers?: unknown; error?: string };
      if (
        !response.ok ||
        !Array.isArray(data.tickers) ||
        !data.tickers.every((ticker) => typeof ticker === "string")
      ) {
        throw new Error(data.error || "Unable to save your market watchlist.");
      }
      setWatchlistTickers(data.tickers);
      setWatchlistPage(1);
      invalidateClientApiCache("/api/watchlist");
      return true;
    } catch (error) {
      setWatchlistError(
        error instanceof Error ? error.message : "Unable to save your market watchlist."
      );
      return false;
    } finally {
      setWatchlistSaving(false);
    }
  }, []);

  useEffect(() => {
    loadPortfolio(false);
    return startVisibilityAwareInterval(() => loadPortfolio(false), 60_000);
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
      if (!watchlistTickers.includes(s.ticker)) return false;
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
  }, [stocks, watchlistTickers, activeSector, searchTerm, sortKey]);

  useEffect(() => {
    setWatchlistPage(1);
  }, [activeSector, searchTerm, sortKey]);

  const watchlistPageCount = Math.max(1, Math.ceil(filteredStocks.length / WATCHLIST_PAGE_SIZE));
  const currentWatchlistPage = Math.min(watchlistPage, watchlistPageCount);
  const paginatedStocks = filteredStocks.slice(
    (currentWatchlistPage - 1) * WATCHLIST_PAGE_SIZE,
    currentWatchlistPage * WATCHLIST_PAGE_SIZE
  );
  const addStockCandidate = (() => {
    const query = watchlistAddInput.trim().toLowerCase();
    if (!query) return undefined;
    const availableStocks = stocks.filter((stock) => !watchlistTickers.includes(stock.ticker));
    const tickerMatch = availableStocks.find((stock) => stock.ticker.toLowerCase() === query);
    if (tickerMatch) return tickerMatch;
    const nameMatches = availableStocks.filter((stock) => stock.name.toLowerCase().includes(query));
    return nameMatches.length === 1 ? nameMatches[0] : undefined;
  })();

  const addWatchlistStock = async () => {
    if (!addStockCandidate || watchlistSaving || watchlistLoading) return;
    if (await saveWatchlist([...watchlistTickers, addStockCandidate.ticker])) {
      setWatchlistAddInput("");
    }
  };

  const getMoverVal = (s: StockItem) => (moverMode === "1m" ? s.pct1M : s.pct1D);

  const pulseCards = [
    { flag: "🇺🇸", name: "S&P 500", data: pulse.sp500 },
    { flag: "🇺🇸", name: "Nasdaq", data: pulse.nasdaq },
    { flag: "🇸🇬", name: "STI (SGX)", data: pulse.sti },
    { flag: "🇩🇪", name: "DAX", data: pulse.dax },
  ];

  if (!portfolioReady) {
    return (
      <section className="glass-card rounded-[24px] p-6 text-sm text-slate-700 dark:text-slate-200" role="status">
        Loading your secure portfolio…
      </section>
    );
  }

  if (portfolioError) {
    return (
      <section className="glass-card rounded-[24px] p-6 space-y-3">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Unable to load your portfolio</h1>
        <p className="text-sm text-slate-700 dark:text-slate-200">{portfolioError}</p>
        <Link href="/account" className="glass-cta-dark inline-flex px-4 py-2 rounded-full text-sm font-semibold">
          Account and broker connections
        </Link>
      </section>
    );
  }

  const connectedHoldingsSection = (
    <section className="glass-card rounded-[22px] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {demoAccount ? "Demo portfolio" : "Your connected holdings"}
            </h2>
            {demoAccount && (
              <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                FICTIONAL SAMPLE DATA
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {demoAccount
              ? "Example holdings for demonstration only. No broker account or live portfolio is connected."
              : "Read-only holdings loaded from the broker accounts you authorized."}
          </p>
        </div>
        <Link
          href="/account"
          className="glass-subcard rounded-full px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-white"
        >
          Manage broker connections
        </Link>
      </div>
      {customerPortfolios.map((portfolio) => {
        const marketValue = portfolio.holdings.reduce(
          (total, holding) => total + (holding.marketValue ?? 0),
          0
        );
        const investedValue = portfolio.holdings.reduce(
          (total, holding) => total + holding.investedValue,
          0
        );
        const pnl = portfolio.holdings.reduce(
          (total, holding) => total + (holding.pnl ?? 0),
          0
        );
        return (
          <div key={portfolio.broker} className="glass-subcard rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 dark:text-white">{portfolio.label}</h3>
              {!portfolio.error && (
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  {portfolio.holdings.length} holdings
                </span>
              )}
            </div>
            {portfolio.error ? (
              <p className="text-sm text-rose-700 dark:text-rose-300">{portfolio.error}</p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    ["Market value", marketValue],
                    ["Invested value", investedValue],
                    ["Unrealized P&L", pnl],
                  ].map(([label, amount]) => (
                    <div key={label} className="rounded-xl bg-white/25 dark:bg-slate-950/20 px-3 py-2">
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">{label}</div>
                      <div className="font-bold tabular-nums text-slate-900 dark:text-white">
                        {typeof amount === "number"
                          ? `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                          : "—"}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="overflow-x-auto rounded-xl border border-white/20">
                  <table className="w-full min-w-[620px] text-left text-xs">
                    <thead className="bg-white/25 dark:bg-slate-900/25 text-slate-700 dark:text-slate-200">
                      <tr>
                        {["Instrument", "Qty", "Avg. price", "Last price", "Market value", "P&L"].map((heading) => (
                          <th key={heading} className="px-3 py-2.5 font-semibold">{heading}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {portfolio.holdings.map((holding) => (
                        <tr key={`${holding.exchange}:${holding.ticker}`} className="border-t border-white/15 text-slate-800 dark:text-slate-100">
                          <td className="px-3 py-2.5">
                            <div className="font-bold">{holding.ticker}</div>
                            <div className="text-[10px] opacity-70">{holding.name}</div>
                          </td>
                          <td className="px-3 py-2.5 tabular-nums">{holding.quantity}</td>
                          <td className="px-3 py-2.5 tabular-nums">{holding.averagePrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                          <td className="px-3 py-2.5 tabular-nums">{holding.lastPrice?.toLocaleString("en-IN", { minimumFractionDigits: 2 }) ?? "—"}</td>
                          <td className="px-3 py-2.5 tabular-nums">{holding.marketValue?.toLocaleString("en-IN", { minimumFractionDigits: 2 }) ?? "—"}</td>
                          <td className={`px-3 py-2.5 tabular-nums ${holding.pnl === null ? "" : holding.pnl >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>
                            {holding.pnl?.toLocaleString("en-IN", { minimumFractionDigits: 2 }) ?? "—"}
                          </td>
                        </tr>
                      ))}
                      {portfolio.holdings.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-3 py-4 text-slate-600 dark:text-slate-300">
                            No holdings were returned by this broker.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        );
      })}
    </section>
  );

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
              Portfolio Dashboard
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
            Your connected holdings and market overview · Updated{" "}
            <strong className="text-slate-950 dark:text-white">{lastUpdated}</strong> · Market data auto-syncs every 60s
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

      {connectedHoldingsSection}

      {MARKET_WATCHLIST_ENABLED && (
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Market Watchlist ({watchlistTickers.length} stocks)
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

        <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Customize your watchlist</h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Track stocks separately from your broker holdings. Your choices are saved to your account.
            </p>
          </div>
          <form
            className="flex flex-col sm:flex-row gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void addWatchlistStock();
            }}
          >
            <input
              type="search"
              list="watchlist-stock-catalog"
              value={watchlistAddInput}
              onChange={(event) => setWatchlistAddInput(event.target.value)}
              placeholder="Find a stock by ticker or company name"
              aria-label="Find a stock to add to your watchlist"
              disabled={watchlistLoading || watchlistSaving || Boolean(watchlistError)}
              className="min-w-0 flex-1 px-4 py-2.5 text-sm glass-pill-track rounded-xl text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:opacity-50"
            />
            <datalist id="watchlist-stock-catalog">
              {stocks
                .filter((stock) => !watchlistTickers.includes(stock.ticker))
                .map((stock) => (
                  <option key={stock.ticker} value={stock.ticker} label={stock.name} />
                ))}
            </datalist>
            <button
              type="submit"
              disabled={!addStockCandidate || watchlistLoading || watchlistSaving || Boolean(watchlistError)}
              className="glass-cta-dark rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {watchlistSaving ? "Saving…" : "＋ Add stock"}
            </button>
          </form>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Choose from the stocks currently supported by this market dashboard.
          </p>
          {watchlistAddInput.trim() && !addStockCandidate && !watchlistLoading && !watchlistError && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              No new supported stock matches that entry. Select a ticker from the suggestions.
            </p>
          )}
          {watchlistError && (
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
              {watchlistError} Check that the user watchlist migration has been applied, then reload.
            </p>
          )}
          {watchlistLoading && (
            <p role="status" className="text-xs text-slate-600 dark:text-slate-300">
              Loading your saved watchlist…
            </p>
          )}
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

        {watchlistError ? null : filteredStocks.length === 0 ? (
          <div className="text-center py-14 glass-card rounded-[22px] text-slate-600 dark:text-slate-300 text-sm">
            {watchlistTickers.length === 0
              ? "Your watchlist is empty. Add a stock above to start tracking it."
              : "No matching stocks found. Try clearing your search or selecting “All” sectors."}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {paginatedStocks.map((s, idx) => {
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
                      <div className="flex min-w-0 items-start gap-2">
                        <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">{s.ticker}</h3>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full glass-subcard text-slate-700 dark:text-slate-300">
                            {s.exchange}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{s.name}</p>
                        </div>
                        <button
                          type="button"
                        disabled={watchlistLoading || watchlistSaving || Boolean(watchlistError)}
                          onClick={() => {
                            void saveWatchlist(watchlistTickers.filter((ticker) => ticker !== s.ticker));
                          }}
                          aria-label={`Remove ${s.ticker} from watchlist`}
                          title={`Remove ${s.ticker}`}
                          className="shrink-0 rounded-full border border-slate-300/60 dark:border-white/15 px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300 transition hover:border-rose-400/70 hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-300 disabled:opacity-50"
                        >
                          Remove
                        </button>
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
        {!watchlistError && filteredStocks.length > 0 && (
          <nav
            aria-label="Market watchlist pages"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 glass-card rounded-2xl px-4 py-3"
          >
            <p className="text-xs text-slate-600 dark:text-slate-300" aria-live="polite">
              Showing {(currentWatchlistPage - 1) * WATCHLIST_PAGE_SIZE + 1}–
              {Math.min(currentWatchlistPage * WATCHLIST_PAGE_SIZE, filteredStocks.length)} of{" "}
              {filteredStocks.length} stocks
            </p>
            <div className="flex items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => setWatchlistPage((page) => Math.max(1, page - 1))}
                disabled={currentWatchlistPage <= 1}
                className="rounded-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition hover:bg-white/50 dark:hover:bg-slate-800/60 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← Previous
              </button>
              {Array.from({ length: watchlistPageCount }, (_, index) => index + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setWatchlistPage(page)}
                  aria-label={`Page ${page}`}
                  aria-current={page === currentWatchlistPage ? "page" : undefined}
                  className={`h-9 min-w-9 rounded-full px-3 text-xs font-bold transition ${
                    page === currentWatchlistPage
                      ? "glass-cta-dark text-white shadow-lg shadow-sky-900/20"
                      : "text-slate-700 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-slate-800/60"
                  }`}
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setWatchlistPage((page) => Math.min(watchlistPageCount, page + 1))}
                disabled={currentWatchlistPage >= watchlistPageCount}
                className="rounded-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition hover:bg-white/50 dark:hover:bg-slate-800/60 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          </nav>
        )}
      </section>
      )}
    </div>
  );
}
