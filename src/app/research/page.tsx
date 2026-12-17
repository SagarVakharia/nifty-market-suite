"use client";

import { useMemo, useState } from "react";
import { Bar } from "react-chartjs-2";
import { ensureChartsRegistered } from "@/components/ChartRegistry";
import { LONG_TERM_PICKS, SWING_SETUPS, type ResearchPick } from "@/lib/marketData";

ensureChartsRegistered();

type ResearchTab = "longterm" | "swing" | "brief";

export default function ResearchPage() {
  const [activeTab, setActiveTab] = useState<ResearchTab>("longterm");
  const [capital, setCapital] = useState<number>(100000);
  const [riskPct, setRiskPct] = useState<number>(1.5);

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

  const activeList = activeTab === "swing" ? SWING_SETUPS : LONG_TERM_PICKS;

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="9" />
              <polygon points="10 14 12 8 14 14 12 12 10 14" />
            </svg>
          </span>
          <h2 className="text-2xl font-bold text-white">Daily Stock Research &amp; Trade Ideas</h2>
          <span className="px-3 py-0.5 rounded-full text-xs font-medium bg-emerald-950/60 text-emerald-400 border border-emerald-500/40">
            Research Digest · Nov 27–29, 2026
          </span>
        </div>

        <p className="text-xs text-slate-400">
          Curated from brokerage reports &amp; NSE/BSE technical screeners · Educational research only, not investment advice
        </p>

        {/* Sub-tabs */}
        <div className="bg-[#0b1220] border border-slate-800/90 rounded-xl p-1.5 inline-flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("longterm")}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition ${
              activeTab === "longterm"
                ? "bg-indigo-600 text-white"
                : "text-slate-300 hover:text-white hover:bg-slate-800/70"
            }`}
          >
            📈 Long-Term Picks
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("swing")}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition ${
              activeTab === "swing"
                ? "bg-indigo-600 text-white"
                : "text-slate-300 hover:text-white hover:bg-slate-800/70"
            }`}
          >
            ⚡ Swing Trade Setups
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("brief")}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition ${
              activeTab === "brief"
                ? "bg-indigo-600 text-white"
                : "text-slate-300 hover:text-white hover:bg-slate-800/70"
            }`}
          >
            📋 Daily Research Brief
          </button>
        </div>
      </section>

      {/* Position Size Calculator */}
      <section className="bg-[#0b1220] rounded-2xl border border-slate-800/90 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-lg shadow-black/20">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            🧮
          </span>
          <div>
            <h3 className="text-sm font-bold text-white">Position Size Calculator</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Automatically sizes every card&apos;s recommended shares based on your stop-loss risk
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <label className="flex items-center gap-2">
            <span className="text-slate-400">Capital (₹):</span>
            <input
              type="number"
              min={1000}
              step={5000}
              value={capital}
              onChange={(e) => setCapital(Math.max(0, Number(e.target.value)))}
              className="w-28 px-3 py-1.5 rounded-lg bg-[#060a14] border border-slate-700 text-white font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <label className="flex items-center gap-2">
            <span className="text-slate-400">Risk / Trade (%):</span>
            <input
              type="number"
              min={0.25}
              max={10}
              step={0.25}
              value={riskPct}
              onChange={(e) => setRiskPct(Math.max(0, Number(e.target.value)))}
              className="w-20 px-3 py-1.5 rounded-lg bg-[#060a14] border border-slate-700 text-white font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <div className="font-bold text-emerald-400 tabular-nums text-sm">
            Max Risk: ₹{Math.round(maxRisk).toLocaleString("en-IN")}
          </div>
        </div>
      </section>

      {activeTab === "brief" ? (
        <section className="bg-[#0b1220] rounded-2xl border border-slate-800/90 p-5 space-y-4 shadow-lg shadow-black/20">
          <h3 className="text-base font-bold text-white">Daily Research Brief · Nov 27–29, 2026</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm text-slate-300">
            <div className="p-4 rounded-xl bg-[#060a14] border border-slate-800 space-y-2">
              <div className="font-semibold text-emerald-400">Institutional &amp; Macro Backdrop</div>
              <p>
                FIIs notched 19 consecutive sessions of cash buying (+₹1,634 Cr on Nov 27) alongside 4,403 index-future short-covering contracts. Global cues stay constructive with Nasdaq (+2.31%) and DAX (+0.90%) higher ahead of the Dec 2–4 RBI MPC meeting.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#060a14] border border-slate-800 space-y-2">
              <div className="font-semibold text-amber-300">Sector &amp; Stock Highlights</div>
              <p>
                Defence &amp; Capital Goods (BEL +1.72% on ₹619 Cr orders, BHEL +120% YoY Q2 PAT) and Non-Ferrous Metals (HINDZINC silver rebound) lead relative strength. High-conviction long-term basket targets +17% to +52% over 9–15 months.
              </p>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Bar Chart for Long-Term Basket (or Swing Basket) */}
          <section className="bg-[#0b1220] rounded-2xl border border-slate-800/90 p-5 shadow-lg shadow-black/20">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="text-sm sm:text-base font-bold text-white">
                {activeTab === "longterm"
                  ? "📊 Analyst Target Upside (%) — Long-Term Basket"
                  : "⚡ Target Upside (%) — Swing Trade Setups"}
              </h3>
              <span className="text-xs text-slate-400">
                {activeTab === "longterm" ? "9–15 Month Horizon" : "2–10 Day Horizon"}
              </span>
            </div>

            <div className="relative h-60">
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
                        label: (ctx) => ` +${ctx.parsed.y}% Target Upside`,
                      },
                    },
                  },
                  scales: {
                    x: {
                      ticks: { color: "#cbd5e1", font: { size: 11, weight: "bold" } },
                      grid: { display: false },
                    },
                    y: {
                      beginAtZero: true,
                      suggestedMax: activeTab === "longterm" ? 60 : 15,
                      ticks: {
                        color: "#94a3b8",
                        font: { size: 11 },
                        callback: (val) => `+${val}%`,
                      },
                      grid: { color: "rgba(30, 41, 59, 0.55)" },
                    },
                  },
                }}
              />
            </div>
          </section>

          {/* Screening Criteria */}
          <section className="bg-[#0b1220] rounded-2xl border border-slate-800/90 p-5 shadow-lg shadow-black/20">
            <h3 className="text-sm font-bold text-emerald-400 mb-2.5">
              🛡️ {activeTab === "longterm" ? "Long-Term Screening Criteria" : "Swing Setup Screening Rules"}
            </h3>
            <ul className="space-y-1.5 text-xs sm:text-sm text-slate-300 list-disc pl-5">
              {activeTab === "longterm" ? (
                <>
                  <li>Q2 FY27 earnings momentum &amp; 15%+ revenue/profit visibility</li>
                  <li>Defined buy zones &amp; invalidation stop-losses (1.9x–3.3x R:R)</li>
                  <li>Diversified across Consumer, NBFC, AMC, Hotels, Auto &amp; PSU Mining</li>
                </>
              ) : (
                <>
                  <li>Breakout or pullback setups with 1.5x+ relative volume confirmation</li>
                  <li>Strict stop-loss sizing capped at {riskPct}% of ₹{capital.toLocaleString("en-IN")} capital (₹{Math.round(maxRisk).toLocaleString("en-IN")})</li>
                  <li>2–10 trading day holding window with 1.7x–1.9x reward-to-risk</li>
                </>
              )}
            </ul>
          </section>

          {/* Pick Cards */}
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {activeList.map((pick) => {
              const pos = calcPosition(pick);
              return (
                <article
                  key={pick.ticker}
                  className="bg-[#0b1220] rounded-2xl border border-slate-800/90 p-4 flex flex-col justify-between shadow-lg shadow-black/20"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-base font-bold text-white">{pick.ticker}</h4>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-950/80 text-indigo-300 border border-indigo-500/30">
                            {pick.sector}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{pick.name}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-base font-bold text-white tabular-nums">
                          ₹{pick.cmp.toLocaleString("en-IN")}
                        </div>
                        <div className="text-xs font-semibold text-emerald-400 tabular-nums">
                          +{pick.upsidePct}% Upside
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mt-3 p-2.5 rounded-xl bg-[#060a14] border border-slate-800/80 text-xs">
                      <div>
                        <span className="text-slate-500 block">Buy Zone</span>
                        <span className="font-semibold text-slate-200 tabular-nums">{pick.buyZone}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Target</span>
                        <span className="font-semibold text-emerald-400 tabular-nums">
                          ₹{pick.target.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Stop-Loss</span>
                        <span className="font-semibold text-rose-400 tabular-nums">
                          ₹{pick.stopLoss.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 mt-3 leading-relaxed">{pick.thesis}</p>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      Horizon: <strong className="text-slate-200">{pick.horizon}</strong> · R:R{" "}
                      <strong className="text-slate-200">{pick.rr}</strong>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 font-semibold tabular-nums">
                      Size: {pos.shares} sh (₹{Math.round(pos.allocation).toLocaleString("en-IN")})
                    </span>
                  </div>
                </article>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
