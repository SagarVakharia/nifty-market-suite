"use client";

import { motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Doughnut } from "react-chartjs-2";
import { ensureChartsRegistered } from "@/components/ChartRegistry";
import {
  AnimatedNumber,
  RevealSection,
  TiltCard3D,
} from "@/components/MotionPrimitives";
import { useTheme } from "@/components/ThemeProvider";
import {
  cachedJsonFetch,
  startVisibilityAwareInterval,
} from "@/lib/clientApiCache";
import { STOCKS, type StockItem } from "@/lib/marketData";

ensureChartsRegistered();

const COLORS = ["#0ea5e9", "#10b981", "#f59e0b", "#3b82f6", "#fb7185", "#14b8a6", "#64748b"];

export default function SectorsPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [stocks, setStocks] = useState<StockItem[]>(STOCKS);
  const [lastUpdated, setLastUpdated] = useState<string>("Loading live feed...");
  const [refreshing, setRefreshing] = useState(false);

  const loadSectors = useCallback(async (force = false) => {
    setRefreshing(true);
    try {
      const data = await cachedJsonFetch<{ stocks?: StockItem[]; fetchedAt?: string }>(
        "/api/portfolio",
        { ttlMs: 25_000, force }
      );
      if (Array.isArray(data.stocks) && data.stocks.length > 0) {
        setStocks(data.stocks);
      }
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
    loadSectors(false);
    return startVisibilityAwareInterval(() => loadSectors(false), 60_000);
  }, [loadSectors]);

  const entries = useMemo(() => {
    const grouped: Record<string, StockItem[]> = {};
    stocks.forEach((s) => {
      if (!grouped[s.sector]) grouped[s.sector] = [];
      grouped[s.sector].push(s);
    });
    return Object.entries(grouped).sort((a, b) => b[1].length - a[1].length);
  }, [stocks]);

  return (
    <div className="space-y-6">
      <RevealSection className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Sector Mix Breakdown
          </h1>
          <p className="text-xs sm:text-sm text-slate-800/80 dark:text-cyan-100/75 mt-1 tabular-nums">
            Equal-count breakdown across {stocks.length} holdings · Live 1M &amp; 1D sector returns ({lastUpdated})
          </p>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          whileHover={{ scale: 1.02 }}
          disabled={refreshing}
          onClick={() => loadSectors(true)}
          className="glass-cta-dark px-4 py-2 rounded-full text-xs sm:text-sm font-semibold disabled:opacity-50 transition self-start md:self-auto"
        >
          {refreshing ? "Refreshing..." : "↻ Refresh Now"}
        </motion.button>
      </RevealSection>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-2">
          <TiltCard3D
            delay={0.06}
            maxTilt={5}
            glow="cyan"
            className="h-full glass-card rounded-[24px] p-6"
          >
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-0.5">Holdings by Sector</h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mb-5">
                Distribution across {entries.length} sectors
              </p>
              <div className="relative h-64 flex items-center justify-center">
                <Doughnut
                  data={{
                    labels: entries.map(([sec]) => sec),
                    datasets: [
                      {
                        data: entries.map(([, list]) => list.length),
                        backgroundColor: entries.map((_, i) => COLORS[i % COLORS.length]),
                        borderWidth: 2,
                        borderColor: isDark ? "rgba(8, 32, 45, 0.9)" : "rgba(241, 249, 252, 0.95)",
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: "66%",
                    animation: { duration: 750, easing: "easeOutQuart" },
                    plugins: {
                      legend: {
                        display: false,
                      },
                    },
                  }}
                />
                {/* Center Metric (matches Code-XII donut ring) */}
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <div className="text-2xl font-bold text-slate-900 dark:text-white">
                    <AnimatedNumber value={stocks.length} />
                  </div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-300">
                    Holdings
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-5 pt-4 border-t border-slate-900/10 dark:border-white/10 text-xs">
                {entries.map(([sec, list], i) => (
                  <div key={sec} className="flex items-center justify-between gap-2 min-w-0">
                    <span className="flex items-center gap-2 min-w-0 text-slate-800 dark:text-slate-200 font-medium">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: COLORS[i % COLORS.length] }}
                      />
                      <span className="truncate">{sec}</span>
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                      {list.length}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </TiltCard3D>
        </div>

        <RevealSection delay={0.12} className="glass-card rounded-[24px] p-6 lg:col-span-3 overflow-x-auto">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Sector Breakdown</h2>
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-900/10 dark:border-white/10 text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <th className="py-3 pr-4">Sector</th>
                <th className="py-3 px-4">Count</th>
                <th className="py-3 px-4">Avg 1M %</th>
                <th className="py-3 px-4">Avg 1D %</th>
                <th className="py-3 pl-4">Tickers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/10 dark:divide-white/10">
              {entries.map(([sec, list], i) => {
                const avg1M = list.reduce((acc, x) => acc + x.pct1M, 0) / list.length;
                const avg1D = list.reduce((acc, x) => acc + x.pct1D, 0) / list.length;
                return (
                  <tr key={sec}>
                    <td className="py-4 pr-4 font-semibold text-slate-900 dark:text-white">
                      <span className="inline-flex items-center gap-2.5">
                        <span
                          className="w-3 h-3 rounded-full inline-block shrink-0"
                          style={{ background: COLORS[i % COLORS.length] }}
                        />
                        {sec}
                      </span>
                    </td>
                    <td className="py-4 px-4 tabular-nums text-slate-700 dark:text-slate-200">
                      {list.length} ({((list.length / stocks.length) * 100).toFixed(0)}%)
                    </td>
                    <td
                      className={`py-4 px-4 tabular-nums font-bold ${
                        avg1M >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {avg1M >= 0 ? "+" : ""}
                      {avg1M.toFixed(2)}%
                    </td>
                    <td
                      className={`py-4 px-4 tabular-nums font-bold ${
                        avg1D >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {avg1D >= 0 ? "+" : ""}
                      {avg1D.toFixed(2)}%
                    </td>
                    <td className="py-4 pl-4 text-xs">
                      <div className="flex flex-wrap gap-1.5">
                        {list.map((x) => (
                          <span
                            key={x.ticker}
                            className="px-2.5 py-1 rounded-full glass-subcard text-slate-900 dark:text-slate-100 font-semibold"
                          >
                            {x.ticker}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </RevealSection>
      </div>
    </div>
  );
}
