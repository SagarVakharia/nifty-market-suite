"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Doughnut } from "react-chartjs-2";
import { ensureChartsRegistered } from "@/components/ChartRegistry";
import { STOCKS, type StockItem } from "@/lib/marketData";

ensureChartsRegistered();

const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#38bdf8", "#fb7185", "#a78bfa", "#64748b"];

export default function SectorsPage() {
  const [stocks, setStocks] = useState<StockItem[]>(STOCKS);
  const [lastUpdated, setLastUpdated] = useState<string>("Loading live feed...");
  const [refreshing, setRefreshing] = useState(false);

  const loadSectors = useCallback(async (force = false) => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/portfolio${force ? "?refresh=1" : ""}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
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
    const id = setInterval(() => loadSectors(false), 60_000);
    return () => clearInterval(id);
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Sector Mix Breakdown</h2>
          <p className="text-xs text-slate-400 mt-1">
            Equal-count breakdown across your {stocks.length} holdings with live 1-month &amp; 1-day sector performance ({lastUpdated}).
          </p>
        </div>
        <button
          type="button"
          disabled={refreshing}
          onClick={() => loadSectors(true)}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition"
        >
          {refreshing ? "Refreshing..." : "Refresh Now"}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="bg-[#0b1220] rounded-2xl border border-slate-800/90 p-5 lg:col-span-2 shadow-lg shadow-black/20">
          <h3 className="text-base font-semibold text-white mb-1">Holdings by Sector</h3>
          <p className="text-xs text-slate-400 mb-4">
            Share count distribution across {entries.length} sectors
          </p>
          <div className="relative h-72">
            <Doughnut
              data={{
                labels: entries.map(([sec]) => sec),
                datasets: [
                  {
                    data: entries.map(([, list]) => list.length),
                    backgroundColor: entries.map((_, i) => COLORS[i % COLORS.length]),
                    borderWidth: 2,
                    borderColor: "#0b1220",
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    position: "bottom",
                    labels: {
                      boxWidth: 12,
                      font: { size: 11 },
                      color: "#cbd5e1",
                    },
                  },
                },
              }}
            />
          </div>
        </div>

        <div className="bg-[#0b1220] rounded-2xl border border-slate-800/90 p-5 lg:col-span-3 overflow-x-auto shadow-lg shadow-black/20">
          <h3 className="text-base font-semibold text-white mb-3">Sector Breakdown</h3>
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <th className="py-2 pr-3">Sector</th>
                <th className="py-2 px-3">Count</th>
                <th className="py-2 px-3">Avg 1M %</th>
                <th className="py-2 px-3">Avg 1D %</th>
                <th className="py-2 pl-3">Tickers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {entries.map(([sec, list], i) => {
                const avg1M = list.reduce((acc, x) => acc + x.pct1M, 0) / list.length;
                const avg1D = list.reduce((acc, x) => acc + x.pct1D, 0) / list.length;
                return (
                  <tr key={sec}>
                    <td className="py-3 pr-3 font-medium text-slate-100">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                          style={{ background: COLORS[i % COLORS.length] }}
                        />
                        {sec}
                      </span>
                    </td>
                    <td className="py-3 px-3 tabular-nums text-slate-300">
                      {list.length} ({((list.length / stocks.length) * 100).toFixed(0)}%)
                    </td>
                    <td
                      className={`py-3 px-3 tabular-nums font-semibold ${
                        avg1M >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {avg1M >= 0 ? "+" : ""}
                      {avg1M.toFixed(2)}%
                    </td>
                    <td
                      className={`py-3 px-3 tabular-nums font-semibold ${
                        avg1D >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {avg1D >= 0 ? "+" : ""}
                      {avg1D.toFixed(2)}%
                    </td>
                    <td className="py-3 pl-3 text-xs text-slate-300">
                      <div className="flex flex-wrap gap-1.5">
                        {list.map((x) => (
                          <span
                            key={x.ticker}
                            className="px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700/70 text-slate-200 font-medium"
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
        </div>
      </div>
    </div>
  );
}
