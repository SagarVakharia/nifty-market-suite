"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bar } from "react-chartjs-2";
import { ensureChartsRegistered } from "@/components/ChartRegistry";
import { useTheme } from "@/components/ThemeProvider";
import { WhatsAppDigestCard } from "@/components/WhatsAppDigestCard";
import { LONG_TERM_PICKS, SWING_SETUPS, type ResearchPick } from "@/lib/marketData";

ensureChartsRegistered();

type ResearchTab = "longterm" | "swing" | "brief";

export default function ResearchPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [activeTab, setActiveTab] = useState<ResearchTab>("longterm");
  const [capital, setCapital] = useState<number>(100000);
  const [riskPct, setRiskPct] = useState<number>(1.5);
  const [longTermPicks, setLongTermPicks] = useState<ResearchPick[]>(LONG_TERM_PICKS);
  const [swingSetups, setSwingSetups] = useState<ResearchPick[]>(SWING_SETUPS);
  const [lastUpdated, setLastUpdated] = useState<string>("Loading live CMP...");
  const [refreshing, setRefreshing] = useState(false);

  const loadResearch = useCallback(async (force = false) => {
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/market/live?scope=research${force ? "&refresh=1" : ""}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.longTermPicks)) setLongTermPicks(data.longTermPicks);
      if (Array.isArray(data.swingSetups)) setSwingSetups(data.swingSetups);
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
    loadResearch(false);
    const id = setInterval(() => loadResearch(false), 60_000);
    return () => clearInterval(id);
  }, [loadResearch]);

  const maxRisk = useMemo(() => {
    const cap = Number.isFinite(capital) && capital > 0 ? capital : 0;
    const risk = Number.isFinite(riskPct) && riskPct > 0 ? riskPct : 0;
    return (cap * risk) / 100;
  }, [capital, riskPct]);

  const calcPosition = (pick: ResearchPick) => {
    const riskPerShare = Math.max(1, pick.cmp - pick.stopLoss);
    const shares = Math.max(0, Math.floor(maxRisk / riskPerShare));
    const allocation = shares * pick.cmp;
    return { shares, allocation, riskPerShare };
  };

  const activeList = activeTab === "swing" ? swingSetups : longTermPicks;

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-indigo-500/10 dark:bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9" />
                <polygon points="10 14 12 8 14 14 12 12 10 14" />
              </svg>
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Daily Stock Research &amp; Trade Ideas</h2>
            <span className="px-3 py-1 rounded-full text-xs sm:text-sm font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/40">
              Live CMP · Updated {lastUpdated}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/alerts/daily?format=csv"
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition"
            >
              ⬇ Download Swing CSV
            </a>
            <button
              type="button"
              disabled={refreshing}
              onClick={() => loadResearch(true)}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition"
            >
              {refreshing ? "Refreshing..." : "Refresh CMP"}
            </button>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          Curated from brokerage reports &amp; NSE/BSE technical screeners with live NSE CMP · Educational research only, not investment advice
        </p>

        {/* Sub-tabs */}
        <div className="bg-white dark:bg-[#0b1220] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-2 grid grid-cols-1 sm:inline-flex sm:flex-wrap gap-2 w-full sm:w-auto shadow-sm dark:shadow-lg dark:shadow-black/25">
          <button
            type="button"
            onClick={() => setActiveTab("longterm")}
            className={`inline-flex items-center justify-center sm:justify-start gap-2 px-4 py-3 sm:py-2.5 rounded-xl text-sm font-semibold border transition ${
              activeTab === "longterm"
                ? "bg-indigo-600 text-white border-indigo-500 dark:border-indigo-400/70 shadow-md shadow-indigo-500/20 dark:shadow-indigo-950/60"
                : "bg-slate-100/90 dark:bg-[#060a14]/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800/90 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/75 dark:hover:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            <span>📈</span>
            <span>Long-Term Picks</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("swing")}
            className={`inline-flex items-center justify-center sm:justify-start gap-2 px-4 py-3 sm:py-2.5 rounded-xl text-sm font-semibold border transition ${
              activeTab === "swing"
                ? "bg-indigo-600 text-white border-indigo-500 dark:border-indigo-400/70 shadow-md shadow-indigo-500/20 dark:shadow-indigo-950/60"
                : "bg-slate-100/90 dark:bg-[#060a14]/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800/90 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/75 dark:hover:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            <span>⚡</span>
            <span>Swing Trade Setups</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("brief")}
            className={`inline-flex items-center justify-center sm:justify-start gap-2 px-4 py-3 sm:py-2.5 rounded-xl text-sm font-semibold border transition ${
              activeTab === "brief"
                ? "bg-indigo-600 text-white border-indigo-500 dark:border-indigo-400/70 shadow-md shadow-indigo-500/20 dark:shadow-indigo-950/60"
                : "bg-slate-100/90 dark:bg-[#060a14]/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800/90 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/75 dark:hover:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            <span>📋</span>
            <span>Daily Research Brief</span>
          </button>
        </div>
      </section>

      {/* Position Size Calculator */}
      <section className="bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-sm dark:shadow-lg dark:shadow-black/20">
        <div className="flex items-start gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0 text-lg">
            🧮
          </span>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Position Size Calculator</h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Automatically sizes every card&apos;s recommended shares based on live CMP and stop-loss risk
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
          <label className="flex items-center gap-2.5">
            <span className="text-slate-600 dark:text-slate-400">Capital (₹):</span>
            <input
              type="number"
              min={1000}
              step={5000}
              value={capital}
              onChange={(e) => setCapital(Math.max(0, Number(e.target.value)))}
              className="w-32 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#060a14] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <label className="flex items-center gap-2.5">
            <span className="text-slate-600 dark:text-slate-400">Risk / Trade (%):</span>
            <input
              type="number"
              min={0.25}
              max={10}
              step={0.25}
              value={riskPct}
              onChange={(e) => setRiskPct(Math.max(0, Number(e.target.value)))}
              className="w-24 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#060a14] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <div className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums text-sm sm:text-base">
            Max Risk: ₹{Math.round(maxRisk).toLocaleString("en-IN")}
          </div>
        </div>
      </section>

      {activeTab === "brief" ? (
        <section className="bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-6 sm:p-7 space-y-5 shadow-sm dark:shadow-lg dark:shadow-black/20">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Daily Research Brief</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="font-semibold text-emerald-600 dark:text-emerald-400 text-sm">Institutional &amp; Macro Backdrop</div>
              <p>
                Live NSE prices auto-refresh every 60 seconds via Yahoo Finance. Check the BTST &amp; Global tabs for live Nifty 50, India VIX, USD/INR, and US/EU/Asia directional cues.
              </p>
            </div>
            <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="font-semibold text-amber-700 dark:text-amber-300 text-sm">Target Upside &amp; Sizing</div>
              <p>
                Each pick&apos;s upside percentage and recommended share count dynamically recalculate from its live NSE CMP against its target and invalidation stop-loss.
              </p>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className="bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-6 shadow-sm dark:shadow-lg dark:shadow-black/20">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {activeTab === "longterm"
                  ? "📊 Target Upside (%) from Live CMP — Long-Term Basket"
                  : "⚡ Target Upside (%) from Live CMP — Swing Trade Setups"}
              </h3>
              <span className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {activeTab === "longterm" ? "9–15 Month Horizon" : "2–10 Day Horizon"}
              </span>
            </div>

            <div className="relative h-64">
              <Bar
                data={{
                  labels: activeList.map((p) => p.ticker),
                  datasets: [
                    {
                      data: activeList.map((p) => p.upsidePct),
                      backgroundColor: activeList.map((p) => p.color),
                      borderRadius: 8,
                      borderSkipped: false,
                      barPercentage: 0.55,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      callbacks: {
                        label: (ctx) => ` ${Number(ctx.parsed.y) >= 0 ? "+" : ""}${ctx.parsed.y}% Target Upside`,
                      },
                    },
                  },
                  scales: {
                    x: {
                      ticks: { color: isDark ? "#cbd5e1" : "#334155", font: { size: 11, weight: "bold" } },
                      grid: { display: false },
                    },
                    y: {
                      beginAtZero: true,
                      ticks: {
                        color: isDark ? "#94a3b8" : "#475569",
                        font: { size: 11 },
                        callback: (val) => `${Number(val) >= 0 ? "+" : ""}${val}%`,
                      },
                      grid: { color: isDark ? "rgba(30, 41, 59, 0.55)" : "rgba(148, 163, 184, 0.25)" },
                    },
                  },
                }}
              />
            </div>
          </section>

          <section className="bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-6 shadow-sm dark:shadow-lg dark:shadow-black/20">
            <h3 className="text-base font-bold text-emerald-700 dark:text-emerald-400 mb-3">
              🛡️ {activeTab === "longterm" ? "Long-Term Screening Criteria" : "Swing Setup Screening Rules"}
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-5 leading-relaxed">
              {activeTab === "longterm" ? (
                <>
                  <li>Q2 FY27 earnings momentum &amp; 15%+ revenue/profit visibility</li>
                  <li>Defined buy zones &amp; invalidation stop-losses with live upside tracking</li>
                  <li>Diversified across Consumer, NBFC, AMC, Hotels, Auto &amp; PSU Mining</li>
                </>
              ) : (
                <>
                  <li>Breakout or pullback setups with relative volume confirmation</li>
                  <li>Strict stop-loss sizing capped at {riskPct}% of ₹{capital.toLocaleString("en-IN")} capital (₹{Math.round(maxRisk).toLocaleString("en-IN")})</li>
                  <li>2–10 trading day holding window</li>
                </>
              )}
            </ul>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {activeList.map((pick) => {
              const pos = calcPosition(pick);
              return (
                <article
                  key={pick.ticker}
                  className="min-w-0 bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 hover:border-slate-300 dark:hover:border-slate-700 p-5 sm:p-6 flex flex-col justify-between transition shadow-sm dark:shadow-lg dark:shadow-black/25"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h4 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">{pick.ticker}</h4>
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                            {pick.sector}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">{pick.name}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                          ₹{pick.cmp.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        <div
                          className={`text-xs sm:text-sm font-semibold tabular-nums mt-0.5 ${
                            pick.upsidePct >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {pick.upsidePct >= 0 ? "+" : ""}
                          {pick.upsidePct}% Upside
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 mt-4 p-3.5 rounded-xl bg-slate-50 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800/80 text-xs sm:text-sm">
                      <div>
                        <span className="text-slate-500 text-xs block mb-0.5">Buy Zone</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">{pick.buyZone}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-xs block mb-0.5">Target</span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          ₹{pick.target.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-xs block mb-0.5">Stop-Loss</span>
                        <span className="font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                          ₹{pick.stopLoss.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-4 leading-relaxed">{pick.thesis}</p>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="text-slate-600 dark:text-slate-400">
                      Horizon: <strong className="text-slate-900 dark:text-slate-200">{pick.horizon}</strong> · R:R{" "}
                      <strong className="text-slate-900 dark:text-slate-200">{pick.rr}</strong>
                    </span>
                    <span className="px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-semibold tabular-nums text-xs">
                      Size: {pos.shares} sh (₹{Math.round(pos.allocation).toLocaleString("en-IN")})
                    </span>
                  </div>
                </article>
              );
            })}
          </section>
        </>
      )}

      <WhatsAppDigestCard />
    </div>
  );
}
