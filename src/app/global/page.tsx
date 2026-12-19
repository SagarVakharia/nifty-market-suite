"use client";

import { motion } from "framer-motion";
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
import { GLOBAL_CHARTS_DATA } from "@/lib/marketData";

ensureChartsRegistered();

interface IndexData {
  price: number;
  change1D: number;
  pct1D: number;
  labels: string[];
  values: number[];
  lastDate: string;
  color: string;
}

interface MarketOverviewResponse {
  fetchedAt: string;
  source: "live" | "snapshot";
  fx: {
    rate: number;
    source: string;
    updatedAt: string;
    pct1D: number;
    labels: string[];
    values: number[];
  };
  indices: {
    sp500: IndexData;
    nasdaq: IndexData;
    dax: IndexData;
    sti: IndexData;
    nifty: IndexData;
    sensex: IndexData;
  };
}

export default function GlobalPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [liveCues, setLiveCues] = useState({ us: 1.96, de: 0.9, sg: 0.66, fx: 0.59 });
  const [cues, setCues] = useState({ us: 1.96, de: 0.9, sg: 0.66, fx: 0.59 });
  const [userEdited, setUserEdited] = useState(false);
  const [usdAmount, setUsdAmount] = useState("100");
  const [refreshing, setRefreshing] = useState(false);
  const [dataSource, setDataSource] = useState<"live" | "snapshot">("snapshot");
  const [lastUpdated, setLastUpdated] = useState("Loading live feed...");

  const [market, setMarket] = useState<MarketOverviewResponse["indices"]>({
    sp500: {
      price: 7297.49,
      change1D: 114.71,
      pct1D: 1.6,
      labels: GLOBAL_CHARTS_DATA.us.labels,
      values: GLOBAL_CHARTS_DATA.us.values,
      lastDate: "Snapshot",
      color: GLOBAL_CHARTS_DATA.us.color,
    },
    nasdaq: {
      price: 24129.5,
      change1D: 543.7,
      pct1D: 2.31,
      labels: GLOBAL_CHARTS_DATA.us.labels,
      values: GLOBAL_CHARTS_DATA.us.values,
      lastDate: "Snapshot",
      color: "#10b981",
    },
    dax: {
      price: 25441.24,
      change1D: 225.72,
      pct1D: 0.9,
      labels: GLOBAL_CHARTS_DATA.de.labels,
      values: GLOBAL_CHARTS_DATA.de.values,
      lastDate: "Snapshot",
      color: GLOBAL_CHARTS_DATA.de.color,
    },
    sti: {
      price: 4995.23,
      change1D: 32.59,
      pct1D: 0.66,
      labels: GLOBAL_CHARTS_DATA.sg.labels,
      values: GLOBAL_CHARTS_DATA.sg.values,
      lastDate: "Snapshot",
      color: GLOBAL_CHARTS_DATA.sg.color,
    },
    nifty: {
      price: 25607.2,
      change1D: -277.0,
      pct1D: -1.07,
      labels: ["Snapshot"],
      values: [25607.2],
      lastDate: "Snapshot",
      color: "#6366f1",
    },
    sensex: {
      price: 83339.26,
      change1D: -985.74,
      pct1D: -1.17,
      labels: ["Snapshot"],
      values: [83339.26],
      lastDate: "Snapshot",
      color: "#38bdf8",
    },
  });

  const [liveFx, setLiveFx] = useState({
    rate: 92.9955,
    source: "snapshot",
    updatedAt: "Snapshot",
    labels: GLOBAL_CHARTS_DATA.fx.labels,
    values: GLOBAL_CHARTS_DATA.fx.values,
  });

  const loadMarket = useCallback(
    async (force = false) => {
      setRefreshing(true);
      try {
        const res = await fetch(`/api/market/live${force ? "?refresh=1" : ""}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data: MarketOverviewResponse = await res.json();
        setMarket(data.indices);
        setLiveFx({
          rate: data.fx.rate,
          source: data.fx.source,
          updatedAt: new Date(data.fx.updatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
          labels: data.fx.labels,
          values: data.fx.values,
        });
        const nextLiveCues = {
          us: +(((data.indices.sp500.pct1D + data.indices.nasdaq.pct1D) / 2)).toFixed(2),
          de: +data.indices.dax.pct1D.toFixed(2),
          sg: +data.indices.sti.pct1D.toFixed(2),
          fx: +data.fx.pct1D.toFixed(2),
        };
        setLiveCues(nextLiveCues);
        if (!userEdited) {
          setCues(nextLiveCues);
        }
        setDataSource(data.source);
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
    },
    [userEdited]
  );

  useEffect(() => {
    loadMarket(false);
    const id = setInterval(() => loadMarket(false), 60_000);
    return () => clearInterval(id);
  }, [loadMarket]);

  const prediction = useMemo(() => {
    const compositePct = (0.4 * cues.us + 0.2 * cues.de + 0.2 * cues.sg - 0.2 * cues.fx) * 0.7;
    const baseNifty = market.nifty.price;
    const gapPts = baseNifty * (compositePct / 100);
    const projNifty = baseNifty + gapPts;
    const score = Math.max(-100, Math.min(100, Math.round(compositePct * 100)));

    let badge = "Bearish · Gap-Down Risk";
    let badgeClass = "bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/40";
    if (gapPts > 150) {
      badge = "Bullish · Moderate Gap-Up";
      badgeClass = "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/40";
    } else if (gapPts >= 40) {
      badge = "Mildly Positive Open";
      badgeClass = "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30";
    } else if (gapPts > -40) {
      badge = "Neutral · Flat Open";
      badgeClass = "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700";
    }

    return { compositePct, gapPts, projNifty, score, badge, badgeClass };
  }, [cues, market.nifty.price]);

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
      subtitle: `Latest session: ${market.sp500.lastDate}`,
      headline: market.sp500.price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      delta: `${market.sp500.pct1D >= 0 ? "+" : ""}${market.sp500.pct1D.toFixed(2)}% · Nasdaq: ${market.nasdaq.price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${market.nasdaq.pct1D >= 0 ? "+" : ""}${market.nasdaq.pct1D.toFixed(2)}%)`,
      deltaColor: market.sp500.pct1D >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400",
      data: market.sp500,
    },
    {
      title: "🇩🇪 German Market (DAX)",
      subtitle: `Latest session: ${market.dax.lastDate}`,
      headline: market.dax.price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      delta: `${market.dax.change1D >= 0 ? "+" : ""}${market.dax.change1D.toFixed(2)} (${market.dax.pct1D >= 0 ? "+" : ""}${market.dax.pct1D.toFixed(2)}%)`,
      deltaColor: market.dax.pct1D >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400",
      data: market.dax,
    },
    {
      title: "🇸🇬 Singapore Market (Straits Times Index)",
      subtitle: `Latest session: ${market.sti.lastDate}`,
      headline: market.sti.price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      delta: `${market.sti.change1D >= 0 ? "+" : ""}${market.sti.change1D.toFixed(2)} (${market.sti.pct1D >= 0 ? "+" : ""}${market.sti.pct1D.toFixed(2)}%)`,
      deltaColor: market.sti.pct1D >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400",
      data: market.sti,
    },
  ];

  const fxMin = Math.min(...liveFx.values);
  const fxMax = Math.max(...liveFx.values);

  return (
    <div className="space-y-6">
      {/* Code-XII Title Header + Live Feed Pill */}
      <motion.div
        initial={{ y: 8 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Global Markets &amp; FX Cues
            </h1>
            <span
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${
                dataSource === "live"
                  ? "bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 border-emerald-500/30"
                  : "bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-500/30"
              }`}
            >
              <LivePulseDot color={dataSource === "live" ? "emerald" : "amber"} />
              {dataSource === "live" ? "Live Global & FX Feed" : "Snapshot Fallback"}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-800/80 dark:text-cyan-100/75 mt-1 tabular-nums">
            Updated <strong className="text-slate-950 dark:text-white">{lastUpdated}</strong> · US, Europe, Singapore &amp; USD/INR directional signals
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setUserEdited(false);
              setCues(liveCues);
            }}
            className="glass-subcard px-4 py-2 rounded-full text-xs sm:text-sm font-semibold text-slate-900 dark:text-white hover:bg-white/80 dark:hover:bg-slate-800/80 transition"
          >
            Reset Cues
          </button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            whileHover={{ scale: 1.02 }}
            disabled={refreshing}
            onClick={() => loadMarket(true)}
            className="glass-cta-dark px-4 py-2 rounded-full text-xs sm:text-sm font-semibold disabled:opacity-50 transition"
          >
            {refreshing ? "Refreshing..." : "↻ Refresh Now"}
          </motion.button>
        </div>
      </motion.div>

      {/* Indian Market Prediction Dashboard */}
      <RevealSection delay={0.08} className="glass-card rounded-[24px] p-5 sm:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-900/10 dark:border-white/10 pb-4 mb-5">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Nifty Open Prediction Model
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              Combines US, Europe, Singapore cues and USD/INR pressure. Drag sliders for what-if scenarios.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Prediction Readout */}
          <div className="rounded-[20px] glass-subcard p-5 flex flex-col justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Projected Next Nifty 50 Open
              </div>
              <div className="flex items-baseline gap-3 mt-2.5 flex-wrap">
                <span className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber value={Math.round(prediction.projNifty)} />
                </span>
                <span
                  className={`text-sm font-bold tabular-nums ${
                    prediction.gapPts >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {prediction.gapPts >= 0 ? "+" : ""}
                  {prediction.gapPts.toFixed(1)} pts ({prediction.compositePct >= 0 ? "+" : ""}
                  {prediction.compositePct.toFixed(2)}%)
                </span>
              </div>
              <div className="mt-3 flex items-center gap-2.5 flex-wrap">
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${prediction.badgeClass}`}
                >
                  {prediction.badge}
                </span>
                <span className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                  Score: {prediction.score >= 0 ? "+" : ""}
                  {prediction.score} / 100
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-4 leading-relaxed">
                Live model inputs: S&amp;P 500 ({market.sp500.pct1D >= 0 ? "+" : ""}
                {market.sp500.pct1D.toFixed(2)}%), Nasdaq ({market.nasdaq.pct1D >= 0 ? "+" : ""}
                {market.nasdaq.pct1D.toFixed(2)}%), DAX ({market.dax.pct1D >= 0 ? "+" : ""}
                {market.dax.pct1D.toFixed(2)}%), STI ({market.sti.pct1D >= 0 ? "+" : ""}
                {market.sti.pct1D.toFixed(2)}%), and USD/INR at ₹{liveFx.rate.toFixed(2)}.
              </p>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-900/10 dark:border-white/10 grid grid-cols-2 gap-3 text-xs sm:text-sm">
              <div>
                <span className="text-slate-500 dark:text-slate-400 text-xs block mb-0.5">Nifty 50 ({market.nifty.lastDate})</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {market.nifty.price.toLocaleString("en-IN", { minimumFractionDigits: 2 })} (
                  {market.nifty.pct1D >= 0 ? "+" : ""}
                  {market.nifty.pct1D.toFixed(2)}%)
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 text-xs block mb-0.5">BSE Sensex ({market.sensex.lastDate})</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {market.sensex.price.toLocaleString("en-IN", { minimumFractionDigits: 2 })} (
                  {market.sensex.pct1D >= 0 ? "+" : ""}
                  {market.sensex.pct1D.toFixed(2)}%)
                </span>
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
                  className="p-4 sm:p-5 rounded-[20px] glass-subcard flex flex-col justify-between"
                >
                  <div className="flex justify-between gap-2 text-xs sm:text-sm font-medium mb-3">
                    <span className="text-slate-900 dark:text-slate-100">{item.label}</span>
                    <span
                      className={`font-bold tabular-nums shrink-0 ${
                        positive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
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
                    onChange={(e) => {
                      setUserEdited(true);
                      setCues((prev) => ({ ...prev, [item.key]: parseFloat(e.target.value) }));
                    }}
                    className="w-full accent-sky-500 cursor-pointer"
                  />
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2.5 leading-relaxed">{item.hint}</p>
                </div>
              );
            })}
          </div>
        </div>
      </RevealSection>

      {/* Global Market Cards & USD/INR Converter */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {chartCards.map((card, idx) => (
          <TiltCard3D
            key={card.title}
            as="article"
            delay={0.08 + idx * 0.06}
            maxTilt={5}
            glow={card.data.pct1D >= 0 ? "emerald" : "rose"}
            className="h-full glass-card rounded-[22px] p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{card.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">{card.subtitle}</p>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber value={card.data.price} decimals={2} />
                </div>
                <div className={`text-xs font-semibold tabular-nums mt-0.5 ${card.deltaColor}`}>
                  {card.delta}
                </div>
              </div>
            </div>

            <div className="relative h-44 mt-4">
              <Line
                data={{
                  labels: card.data.labels,
                  datasets: [
                    {
                      data: card.data.values,
                      borderColor: card.data.color,
                      backgroundColor: `${card.data.color}24`,
                      borderWidth: 2.25,
                      fill: true,
                      tension: 0.28,
                      pointRadius: 2.5,
                      pointHoverRadius: 4,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  animation: { duration: 750, easing: "easeOutQuart" },
                  plugins: { legend: { display: false } },
                  scales: {
                    x: {
                      ticks: { font: { size: 11 }, color: isDark ? "#94a3b8" : "#475569", maxRotation: 0 },
                      grid: { display: false },
                    },
                    y: {
                      ticks: { maxTicksLimit: 4, font: { size: 11 }, color: isDark ? "#94a3b8" : "#475569" },
                      grid: { color: isDark ? "rgba(125, 211, 252, 0.12)" : "rgba(15, 23, 42, 0.07)" },
                    },
                  },
                }}
              />
            </div>
          </TiltCard3D>
        ))}

        {/* USD / INR Card + Live Converter */}
        <TiltCard3D
          as="article"
          delay={0.26}
          maxTilt={5}
          glow="cyan"
          className="h-full glass-card rounded-[22px] p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">💱 Indian Rupee vs US Dollar (USD/INR)</h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                Feed: <span className="capitalize font-semibold text-emerald-700 dark:text-emerald-400">{liveFx.source}</span> · {liveFx.updatedAt}
              </p>
            </div>
            <div className="text-right">
              <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                1 USD = ₹{liveFx.rate.toFixed(4)}
              </div>
              <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
                1 INR = ${(1 / liveFx.rate).toFixed(4)} USD
              </div>
            </div>
          </div>

          <div className="relative h-36 mt-4">
            <Line
              data={{
                labels: liveFx.labels,
                datasets: [
                  {
                    data: liveFx.values,
                    borderColor: GLOBAL_CHARTS_DATA.fx.color,
                    backgroundColor: `${GLOBAL_CHARTS_DATA.fx.color}24`,
                    borderWidth: 2.25,
                    fill: true,
                    tension: 0.28,
                    pointRadius: 2.5,
                    pointHoverRadius: 4,
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 750, easing: "easeOutQuart" },
                plugins: { legend: { display: false } },
                scales: {
                  x: {
                    ticks: { font: { size: 11 }, color: isDark ? "#94a3b8" : "#475569", maxRotation: 0 },
                    grid: { display: false },
                  },
                  y: {
                    ticks: { maxTicksLimit: 4, font: { size: 11 }, color: isDark ? "#94a3b8" : "#475569" },
                    grid: { color: isDark ? "rgba(125, 211, 252, 0.12)" : "rgba(15, 23, 42, 0.07)" },
                  },
                },
              }}
            />
          </div>

          <div className="mt-4 pt-4 border-t border-slate-900/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2.5">
              <label htmlFor="usd-input" className="font-semibold text-slate-700 dark:text-slate-300">
                USD:
              </label>
              <input
                id="usd-input"
                type="number"
                min="0"
                step="10"
                value={usdAmount}
                onChange={(e) => setUsdAmount(e.target.value)}
                className="w-28 px-3 py-1.5 glass-pill-track rounded-full text-slate-900 dark:text-white font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <span className="text-slate-500">=</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">{convertedInr}</span>
            </div>
            <span className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              1M range: ₹{fxMin.toFixed(2)} – ₹{fxMax.toFixed(2)}
            </span>
          </div>
        </TiltCard3D>
      </section>
    </div>
  );
}
