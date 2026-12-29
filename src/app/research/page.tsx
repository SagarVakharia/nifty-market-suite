"use client";

import { motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bar } from "react-chartjs-2";
import { ensureChartsRegistered } from "@/components/ChartRegistry";
import {
  AnimatedNumber,
  LivePulseDot,
  RevealSection,
  TiltCard3D,
} from "@/components/MotionPrimitives";
import { useTheme } from "@/components/ThemeProvider";
import {
  cachedJsonFetch,
  startVisibilityAwareInterval,
} from "@/lib/clientApiCache";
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
      const data = await cachedJsonFetch<{
        longTermPicks?: ResearchPick[];
        swingSetups?: ResearchPick[];
        fetchedAt?: string;
      }>("/api/market/live?scope=research", { ttlMs: 30_000, force });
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
    return startVisibilityAwareInterval(() => loadResearch(false), 60_000);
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
    <div className="space-y-6">
      {/* Header */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Daily Research &amp; Trade Ideas
              </h1>
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 border border-emerald-500/30 tabular-nums">
                <LivePulseDot color="emerald" />
                Live CMP · {lastUpdated}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-800/80 dark:text-cyan-100/75 mt-1 leading-relaxed">
              Curated brokerage ideas &amp; NSE/BSE technical screeners · Educational research only
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/api/alerts/daily?format=csv"
              className="glass-subcard px-4 py-2 rounded-full text-xs sm:text-sm font-semibold text-slate-900 dark:text-white hover:bg-white/80 dark:hover:bg-slate-800/80 transition"
            >
              ⬇ Swing CSV
            </a>
            <button
              type="button"
              disabled={refreshing}
              onClick={() => loadResearch(true)}
              className="glass-cta-dark px-4 py-2 rounded-full text-xs sm:text-sm font-semibold disabled:opacity-50 transition"
            >
              {refreshing ? "Refreshing..." : "↻ Refresh CMP"}
            </button>
          </div>
        </div>

        {/* Code-XII Segmented Pill Track (matches Announcements bar) */}
        <div className="glass-pill-track rounded-2xl sm:rounded-full p-1.5 grid grid-cols-1 sm:grid-cols-3 gap-1.5 w-full">
          {[
            { id: "longterm" as const, icon: "📈", label: "Long-Term Picks", count: longTermPicks.length },
            { id: "swing" as const, icon: "⚡", label: "Swing Trade Setups", count: swingSetups.length },
            { id: "brief" as const, icon: "📋", label: "Daily Research Brief", count: 2 },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl sm:rounded-full text-xs sm:text-sm font-semibold transition ${
                  active
                    ? "text-white"
                    : "text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="research-subtab-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-xl sm:rounded-full glass-cta-dark"
                  />
                )}
                <span className="relative z-10">{tab.icon}</span>
                <span className="relative z-10">{tab.label}</span>
                <span
                  className={`relative z-10 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                    active ? "bg-white/20 text-white" : "glass-subcard text-slate-700 dark:text-slate-200"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Position Size Calculator */}
      <RevealSection delay={0.06} className="glass-card rounded-[22px] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="w-10 h-10 rounded-full glass-subcard flex items-center justify-center shrink-0 text-lg shadow-sm">
            🧮
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Position Size Calculator</h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              Dynamically sizes every pick&apos;s recommended shares from live CMP &amp; stop-loss
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
          <label className="flex items-center gap-2">
            <span className="text-slate-700 dark:text-slate-300 font-medium">Capital (₹):</span>
            <input
              type="number"
              min={1000}
              step={5000}
              value={capital}
              onChange={(e) => {
                const n = Number(e.target.value);
                setCapital(Number.isFinite(n) ? Math.min(1_000_000_000, Math.max(0, n)) : 0);
              }}
              className="w-32 px-3.5 py-2 rounded-full glass-pill-track text-slate-900 dark:text-white font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </label>

          <label className="flex items-center gap-2">
            <span className="text-slate-700 dark:text-slate-300 font-medium">Risk (%):</span>
            <input
              type="number"
              min={0.25}
              max={10}
              step={0.25}
              value={riskPct}
              onChange={(e) => {
                const n = Number(e.target.value);
                setRiskPct(Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0);
              }}
              className="w-24 px-3.5 py-2 rounded-full glass-pill-track text-slate-900 dark:text-white font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </label>

          <div className="font-bold text-emerald-700 dark:text-emerald-300 px-3.5 py-1.5 rounded-full bg-emerald-500/15 text-sm">
            Max Risk: <AnimatedNumber value={Math.round(maxRisk)} prefix="₹" />
          </div>
        </div>
      </RevealSection>

      {activeTab === "brief" ? (
        <section className="glass-card rounded-[24px] p-6 sm:p-7 space-y-5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Daily Research Brief</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <div className="p-5 rounded-[20px] glass-subcard space-y-2">
              <div className="font-bold text-emerald-700 dark:text-emerald-300 text-sm">Institutional &amp; Macro Backdrop</div>
              <p>
                Live NSE prices auto-refresh every 60 seconds via Yahoo Finance. Check the BTST &amp; Global tabs for live Nifty 50, India VIX, USD/INR, and US/EU/Asia directional cues.
              </p>
            </div>
            <div className="p-5 rounded-[20px] glass-subcard space-y-2">
              <div className="font-bold text-sky-700 dark:text-sky-300 text-sm">Target Upside &amp; Sizing</div>
              <p>
                Each pick&apos;s upside percentage and recommended share count dynamically recalculate from its live NSE CMP against its target and invalidation stop-loss.
              </p>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className="glass-card rounded-[24px] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {activeTab === "longterm"
                  ? "Target Upside (%) from Live CMP — Long-Term Basket"
                  : "Target Upside (%) from Live CMP — Swing Trade Setups"}
              </h2>
              <span className="px-3 py-1 rounded-full text-xs font-semibold glass-subcard text-slate-700 dark:text-slate-200">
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
                      backgroundColor: activeList.map((_, i) =>
                        i === activeList.length - 1 ? "#0ea5e9" : "rgba(56, 189, 248, 0.58)"
                      ),
                      hoverBackgroundColor: "#0ea5e9",
                      borderRadius: 10,
                      borderSkipped: false,
                      barPercentage: 0.48,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  animation: { duration: 750, easing: "easeOutQuart" },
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
                      grid: { color: isDark ? "rgba(125, 211, 252, 0.12)" : "rgba(15, 23, 42, 0.07)" },
                    },
                  },
                }}
              />
            </div>
          </section>

          <section className="glass-card rounded-[22px] p-5 sm:p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2.5">
              🛡️ {activeTab === "longterm" ? "Long-Term Screening Criteria" : "Swing Setup Screening Rules"}
            </h3>
            <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-5 leading-relaxed">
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

          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {activeList.map((pick, idx) => {
              const pos = calcPosition(pick);
              return (
                <TiltCard3D
                  key={pick.ticker}
                  as="article"
                  delay={Math.min(idx * 0.05, 0.25)}
                  maxTilt={5}
                  glow={pick.upsidePct >= 0 ? "cyan" : "rose"}
                  className="h-full glass-card rounded-[22px] p-5 sm:p-6"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">{pick.ticker}</h4>
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-800 dark:text-sky-300">
                            {pick.sector}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{pick.name}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-lg font-bold text-slate-900 dark:text-white">
                          <AnimatedNumber value={pick.cmp} decimals={2} prefix="₹" />
                        </div>
                        <div
                          className={`text-xs font-bold tabular-nums mt-0.5 ${
                            pick.upsidePct >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {pick.upsidePct >= 0 ? "+" : ""}
                          {pick.upsidePct}% Upside
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 mt-4 p-3.5 rounded-2xl glass-subcard text-xs sm:text-sm">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] block mb-0.5">Buy Zone</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{pick.buyZone}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] block mb-0.5">Target</span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          ₹{pick.target.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] block mb-0.5">Stop-Loss</span>
                        <span className="font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                          ₹{pick.stopLoss.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-4 leading-relaxed">{pick.thesis}</p>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600 dark:text-slate-300">
                      Horizon: <strong className="text-slate-900 dark:text-white">{pick.horizon}</strong> · R:R{" "}
                      <strong className="text-slate-900 dark:text-white">{pick.rr}</strong>
                    </span>
                    <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-bold tabular-nums">
                      Size: {pos.shares} sh (₹{Math.round(pos.allocation).toLocaleString("en-IN")})
                    </span>
                  </div>
                </TiltCard3D>
              );
            })}
          </section>
        </>
      )}

      <WhatsAppDigestCard />
    </div>
  );
}
