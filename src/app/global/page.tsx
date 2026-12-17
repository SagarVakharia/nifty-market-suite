"use client";

import { useEffect, useMemo, useState } from "react";
import { Line } from "react-chartjs-2";
import { ensureChartsRegistered } from "@/components/ChartRegistry";
import { GLOBAL_CHARTS_DATA } from "@/lib/marketData";

ensureChartsRegistered();

const DEFAULT_CUES = {
  us: 1.96,
  de: 0.90,
  sg: 0.66,
  fx: 0.59,
};

export default function GlobalPage() {
  const [cues, setCues] = useState(DEFAULT_CUES);
  const [usdAmount, setUsdAmount] = useState("100");
  const [liveFx, setLiveFx] = useState<{ rate: number; source: string; updatedAt: string }>({
    rate: 92.9955,
    source: "snapshot",
    updatedAt: "Nov 29, 2026 · 00:30 UTC",
  });

  useEffect(() => {
    fetch("/api/fx")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.usdInr) {
          setLiveFx({
            rate: d.usdInr,
            source: d.source ?? "live",
            updatedAt: d.updatedAt ? new Date(d.updatedAt).toLocaleString("en-IN") : "Live",
          });
        }
      })
      .catch(() => {});
  }, []);

  const prediction = useMemo(() => {
    const compositePct = (0.40 * cues.us + 0.20 * cues.de + 0.20 * cues.sg - 0.20 * cues.fx) * 0.70;
    const baseNifty = 25607.20;
    const gapPts = baseNifty * (compositePct / 100);
    const projNifty = baseNifty + gapPts;
    const score = Math.max(-100, Math.min(100, Math.round(compositePct * 100)));

    let badge = "Bearish · Gap-Down Risk";
    let badgeClass = "bg-rose-950/70 text-rose-300 border-rose-500/40";
    if (gapPts > 150) {
      badge = "Bullish · Moderate Gap-Up";
      badgeClass = "bg-emerald-950/70 text-emerald-300 border-emerald-500/40";
    } else if (gapPts >= 40) {
      badge = "Mildly Positive Open";
      badgeClass = "bg-emerald-950/50 text-emerald-400 border-emerald-500/30";
    } else if (gapPts > -40) {
      badge = "Neutral · Flat Open";
      badgeClass = "bg-slate-800 text-slate-300 border-slate-700";
    }

    return { compositePct, gapPts, projNifty, score, badge, badgeClass };
  }, [cues]);

  const convertedInr = useMemo(() => {
    const val = Number(usdAmount);
    if (!Number.isFinite(val) || val < 0 || val > 100000000) return "Invalid amount";
    return `₹${(val * liveFx.rate).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }, [usdAmount, liveFx.rate]);

  const chartCards = [
    {
      title: "🇺🇸 US Market (S&P 500 & Nasdaq)",
      subtitle: "Closed Fri, Nov 27, 2026 (Early Thanksgiving close)",
      headline: "7,297.49",
      delta: "+1.60% · Nasdaq: 24,129.50 (+2.31%)",
      deltaColor: "text-emerald-400",
      data: GLOBAL_CHARTS_DATA.us,
      prefix: "",
      note: "AI & tech shares rebounded strongly after Thanksgiving, lifting Nasdaq +2.31% and S&P 500 +1.60%.",
    },
    {
      title: "🇩🇪 German Market (DAX)",
      subtitle: "Closed Fri, Nov 27, 2026 · 20:00 CET",
      headline: "25,441.24",
      delta: "+225.72 (+0.90%)",
      deltaColor: "text-emerald-400",
      data: GLOBAL_CHARTS_DATA.de,
      prefix: "",
      note: "DAX extended its two-day recovery above 25,400 after rebounding from mid-week tariff-related lows.",
    },
    {
      title: "🇸🇬 Singapore Market (Straits Times Index)",
      subtitle: "Closed Fri, Nov 27, 2026 · SGX",
      headline: "4,995.23",
      delta: "+32.59 (+0.66%)",
      deltaColor: "text-emerald-400",
      data: GLOBAL_CHARTS_DATA.sg,
      prefix: "",
      note: "STI climbed 0.66% on Friday to approach 5,000, recovering from a 6-month low on banking & energy gains.",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Indian Market Prediction Dashboard */}
      <section className="bg-[#0b1220] rounded-2xl border border-slate-800/90 p-5 shadow-lg shadow-black/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4 mb-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              Indian Market Prediction Dashboard (Monday, Nov 30, 2026)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Directional model combining US, Europe, Singapore cues, USD/INR pressure, and GIFT Nifty implied open. Adjust sliders to test what-if scenarios.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCues(DEFAULT_CUES)}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 bg-[#060a14] hover:bg-slate-800 text-slate-200 self-start transition"
          >
            Reset to Latest Snapshot
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Prediction Readout */}
          <div className="rounded-xl border border-slate-800 bg-[#060a14] p-4 flex flex-col justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Projected Nifty 50 Open
              </div>
              <div className="flex items-baseline gap-2.5 mt-2 flex-wrap">
                <span className="text-3xl font-bold text-white tabular-nums">
                  {Math.round(prediction.projNifty).toLocaleString("en-IN")}
                </span>
                <span
                  className={`text-sm font-bold tabular-nums ${
                    prediction.gapPts >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {prediction.gapPts >= 0 ? "+" : ""}
                  {prediction.gapPts.toFixed(1)} pts ({prediction.compositePct >= 0 ? "+" : ""}
                  {prediction.compositePct.toFixed(2)}%)
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${prediction.badgeClass}`}
                >
                  {prediction.badge}
                </span>
                <span className="text-xs font-medium text-slate-400 tabular-nums">
                  Score: {prediction.score >= 0 ? "+" : ""}
                  {prediction.score} / 100
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-3 leading-relaxed">
                Strong Friday rallies in US tech (Nasdaq +2.31%) and Europe (DAX +0.90%), paired with a steady Singapore STI (+0.66%) and GIFT Nifty at 25,875, point to a positive Monday rebound after Nifty&apos;s 1.07% Friday dip.
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-500 block">Nifty 50 (Nov 27 Close)</span>
                <span className="font-semibold text-slate-200 tabular-nums">25,607.20 (-1.07%)</span>
              </div>
              <div>
                <span className="text-slate-500 block">BSE Sensex (Nov 27 Close)</span>
                <span className="font-semibold text-slate-200 tabular-nums">83,339.26 (-1.17%)</span>
              </div>
            </div>
          </div>

          {/* Interactive Sliders */}
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                key: "us" as const,
                label: "🇺🇸 US Cue (S&P 500 / Nasdaq Avg)",
                min: -4,
                max: 4,
                step: 0.1,
                hint: "Weight: 40% · Drives FPI risk-on & IT/tech sentiment",
                invert: false,
              },
              {
                key: "de" as const,
                label: "🇩🇪 Europe Cue (DAX)",
                min: -4,
                max: 4,
                step: 0.1,
                hint: "Weight: 20% · Reflects global industrial & tariff tone",
                invert: false,
              },
              {
                key: "sg" as const,
                label: "🇸🇬 Asia Cue (Singapore STI)",
                min: -4,
                max: 4,
                step: 0.1,
                hint: "Weight: 20% · Regional Asian banking & trade barometer",
                invert: false,
              },
              {
                key: "fx" as const,
                label: "💱 USD/INR Move (+ = Rupee Weakens)",
                min: -2,
                max: 2,
                step: 0.05,
                hint: "Weight: -20% · Rupee depreciation pressures FPI flows",
                invert: true,
              },
            ].map((item) => {
              const val = cues[item.key];
              const positive = item.invert ? val < 0 : val >= 0;
              return (
                <div
                  key={item.key}
                  className="p-3.5 rounded-xl border border-slate-800 bg-[#060a14]"
                >
                  <div className="flex justify-between text-xs font-medium mb-2">
                    <span className="text-slate-300">{item.label}</span>
                    <span
                      className={`font-bold tabular-nums ${
                        positive ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {val >= 0 ? "+" : ""}
                      {val.toFixed(2)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={item.min}
                    max={item.max}
                    step={item.step}
                    value={val}
                    onChange={(e) =>
                      setCues((prev) => ({ ...prev, [item.key]: parseFloat(e.target.value) }))
                    }
                    className="w-full accent-indigo-500 cursor-pointer"
                  />
                  <p className="text-[11px] text-slate-500 mt-1.5">{item.hint}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Global Market Cards & USD/INR Converter */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {chartCards.map((card) => (
          <article
            key={card.title}
            className="bg-[#0b1220] rounded-2xl border border-slate-800/90 p-4 shadow-lg shadow-black/20"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">{card.title}</h3>
                <p className="text-xs text-slate-400">{card.subtitle}</p>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-white tabular-nums">{card.headline}</div>
                <div className={`text-xs font-semibold tabular-nums ${card.deltaColor}`}>
                  {card.delta}
                </div>
              </div>
            </div>

            <div className="relative h-40 mt-3">
              <Line
                data={{
                  labels: card.data.labels,
                  datasets: [
                    {
                      data: card.data.values,
                      borderColor: card.data.color,
                      backgroundColor: `${card.data.color}20`,
                      borderWidth: 2,
                      fill: true,
                      tension: 0.25,
                      pointRadius: 2.5,
                      pointHoverRadius: 4,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: {
                    x: {
                      ticks: { font: { size: 10 }, color: "#64748b", maxRotation: 0 },
                      grid: { display: false },
                    },
                    y: {
                      ticks: { maxTicksLimit: 4, font: { size: 10 }, color: "#64748b" },
                      grid: { color: "rgba(30, 41, 59, 0.55)" },
                    },
                  },
                }}
              />
            </div>

            <p className="text-xs text-slate-400 mt-3">{card.note}</p>
          </article>
        ))}

        {/* USD / INR Card + Live Converter */}
        <article className="bg-[#0b1220] rounded-2xl border border-slate-800/90 p-4 shadow-lg shadow-black/20">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-white">💱 Indian Rupee vs US Dollar (USD/INR)</h3>
              <p className="text-xs text-slate-400">
                Feed: <span className="capitalize text-emerald-400">{liveFx.source}</span> · {liveFx.updatedAt}
              </p>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold text-white tabular-nums">
                1 USD = ₹{liveFx.rate.toFixed(4)}
              </div>
              <div className="text-xs font-semibold text-rose-400 tabular-nums">
                1 INR = ${(1 / liveFx.rate).toFixed(4)} USD
              </div>
            </div>
          </div>

          <div className="relative h-32 mt-3">
            <Line
              data={{
                labels: GLOBAL_CHARTS_DATA.fx.labels,
                datasets: [
                  {
                    data: GLOBAL_CHARTS_DATA.fx.values,
                    borderColor: GLOBAL_CHARTS_DATA.fx.color,
                    backgroundColor: `${GLOBAL_CHARTS_DATA.fx.color}20`,
                    borderWidth: 2,
                    fill: true,
                    tension: 0.25,
                    pointRadius: 2.5,
                    pointHoverRadius: 4,
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  x: {
                    ticks: { font: { size: 10 }, color: "#64748b", maxRotation: 0 },
                    grid: { display: false },
                  },
                  y: {
                    ticks: { maxTicksLimit: 4, font: { size: 10 }, color: "#64748b" },
                    grid: { color: "rgba(30, 41, 59, 0.55)" },
                  },
                },
              }}
            />
          </div>

          <div className="mt-3 pt-3 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <label htmlFor="usd-input" className="font-medium text-slate-400">
                USD:
              </label>
              <input
                id="usd-input"
                type="number"
                min="0"
                step="10"
                value={usdAmount}
                onChange={(e) => setUsdAmount(e.target.value)}
                className="w-24 px-2 py-1 bg-[#060a14] border border-slate-700 rounded-md text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <span className="text-slate-500">=</span>
              <span className="font-bold text-white tabular-nums">{convertedInr}</span>
            </div>
            <span className="text-[11px] text-slate-500">7D range: ₹92.24 – ₹93.00</span>
          </div>
        </article>
      </section>
    </div>
  );
}
