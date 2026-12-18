"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Line } from "react-chartjs-2";
import { ensureChartsRegistered } from "@/components/ChartRegistry";
import { useTheme } from "@/components/ThemeProvider";
import { WhatsAppDigestCard } from "@/components/WhatsAppDigestCard";
import { GIFT_NIFTY_SERIES } from "@/lib/marketData";

ensureChartsRegistered();

interface LiveCues {
  giftNifty: number;
  spPct: number;
  indiaVix: number;
  usdInr: number;
  baseNifty: number;
}

const FALLBACK_CUES: LiveCues = {
  giftNifty: 25660,
  spPct: 0,
  indiaVix: 14.16,
  usdInr: 92.99,
  baseNifty: 25660.25,
};

export default function BtstPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [liveDefaults, setLiveDefaults] = useState<LiveCues>(FALLBACK_CUES);
  const [cues, setCues] = useState<LiveCues>(FALLBACK_CUES);
  const [userEdited, setUserEdited] = useState(false);
  const [pollIntervalSec, setPollIntervalSec] = useState(30);
  const [countdown, setCountdown] = useState(30);
  const [paused, setPaused] = useState(false);
  const [liveMeta, setLiveMeta] = useState({
    niftyPrice: 25660.25,
    niftyPct: 0,
    vixPrice: 14.16,
    fxRate: 92.99,
    fxTime: "Loading...",
    source: "snapshot" as "live" | "snapshot",
  });
  const [prediction, setPrediction] = useState<{
    score: number;
    gap: number;
    signal: string;
  }>({
    score: 23,
    gap: 0,
    signal: "MILD LONG / SCALP ONLY",
  });
  const [alertStatus, setAlertStatus] = useState<string | null>(null);
  const [sendingAlert, setSendingAlert] = useState(false);
  const [alertSecret, setAlertSecret] = useState("");
  const [needsAlertSecret, setNeedsAlertSecret] = useState(false);

  const fetchPrediction = useCallback(async (inputs: LiveCues) => {
    try {
      const res = await fetch("/api/predict/btst", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(inputs),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.score === "number") {
          setPrediction(data);
        }
      }
    } catch {
      // keep existing state
    }
  }, []);

  const refreshLive = useCallback(
    async (force = false) => {
      try {
        const res = await fetch(`/api/market/live${force ? "?refresh=1" : ""}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          const niftyPrice = data?.indices?.nifty?.price ?? 25660.25;
          const niftyPct = data?.indices?.nifty?.pct1D ?? 0;
          const vixPrice = data?.indices?.vix?.price ?? 14.16;
          const spPct = data?.indices?.sp500?.pct1D ?? 0;
          const fxRate = data?.fx?.rate ?? 92.99;

          const synced: LiveCues = {
            giftNifty: Math.round(niftyPrice),
            spPct: +spPct.toFixed(2),
            indiaVix: +vixPrice.toFixed(2),
            usdInr: +fxRate.toFixed(2),
            baseNifty: +niftyPrice.toFixed(2),
          };

          setLiveDefaults(synced);
          setLiveMeta({
            niftyPrice,
            niftyPct,
            vixPrice,
            fxRate,
            fxTime:
              new Intl.DateTimeFormat("en-IN", {
                timeZone: "Asia/Kolkata",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: true,
              }).format(new Date()) + " IST",
            source: data.source ?? "live",
          });

          if (!userEdited) {
            setCues(synced);
            await fetchPrediction(synced);
          } else {
            await fetchPrediction(cues);
          }
        }
      } catch {
        await fetchPrediction(cues);
      }
      setCountdown(pollIntervalSec);
    },
    [cues, fetchPrediction, pollIntervalSec, userEdited]
  );

  useEffect(() => {
    refreshLive(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPrediction(cues);
    }, 150);
    return () => clearTimeout(timer);
  }, [cues, fetchPrediction]);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          refreshLive(true);
          return pollIntervalSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [paused, pollIntervalSec, refreshLive]);

  const impliedGapPct = useMemo(
    () => (cues.baseNifty > 0 ? (prediction.gap / cues.baseNifty) * 100 : 0),
    [prediction.gap, cues.baseNifty]
  );

  const meterFillPct = useMemo(() => {
    const clamped = Math.max(-100, Math.min(250, prediction.gap));
    return Math.round(((clamped + 100) / 350) * 100);
  }, [prediction.gap]);

  const sendBtstAlert = async () => {
    setSendingAlert(true);
    setAlertStatus(null);
    try {
      const msg = `BTST Signal: ${prediction.signal} | Score: ${prediction.score >= 0 ? "+" : ""}${prediction.score}/100 | Nifty Spot: ${cues.baseNifty} | GIFT Nifty: ${cues.giftNifty} (Gap ${prediction.gap >= 0 ? "+" : ""}${prediction.gap.toFixed(1)} pts)`;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (alertSecret.trim()) {
        headers["x-alert-secret"] = alertSecret.trim();
      }
      const res = await fetch("/api/alerts/send", {
        method: "POST",
        headers,
        body: JSON.stringify({ message: msg }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setNeedsAlertSecret(true);
        setAlertStatus("Protected by CRON_SECRET. Enter your secret to send.");
      } else if (res.ok) {
        setNeedsAlertSecret(false);
        const provider = data.provider ? String(data.provider).toUpperCase() : "configured provider";
        setAlertStatus(`Alert dispatched via ${provider}.`);
      } else {
        setAlertStatus(data.error || "Unable to send alert.");
      }
    } catch {
      setAlertStatus("Failed to call /api/alerts/send.");
    } finally {
      setSendingAlert(false);
    }
  };

  const entryLow = Math.round(cues.baseNifty - 45);
  const entryHigh = Math.round(cues.baseNifty + 15);
  const targetLow = Math.round(cues.baseNifty + 145);
  const targetHigh = Math.max(targetLow + 50, Math.round(cues.giftNifty + 120));
  const stopLoss = Math.round(cues.baseNifty - 110);

  return (
    <div className="space-y-8">
      {/* Command Center Header */}
      <section className="bg-white dark:bg-[#0b1220] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 sm:p-6 flex flex-col gap-4 shadow-sm dark:shadow-lg dark:shadow-black/20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Nifty 50 BTST &amp; GIFT Nifty Command Center</h2>
            <span
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs sm:text-sm font-semibold border ${
                paused
                  ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/40"
                  : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/40"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  paused ? "bg-amber-500 dark:bg-amber-400" : "bg-emerald-500 dark:bg-emerald-400 animate-pulse"
                }`}
              />
              {paused ? "Auto-Refresh Paused" : "Live Auto-Refresh Active"}
            </span>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 tabular-nums">
          Feed:{" "}
          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
            Nifty 50 {liveMeta.niftyPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })} (
            {liveMeta.niftyPct >= 0 ? "+" : ""}
            {liveMeta.niftyPct.toFixed(2)}%) · VIX {liveMeta.vixPrice.toFixed(2)} · USD/INR ₹
            {liveMeta.fxRate.toFixed(4)}
          </span>{" "}
          · Updated: <span className="text-slate-900 dark:text-slate-200">{liveMeta.fxTime}</span>
        </p>

        {/* Poll Control Bar */}
        <div className="flex flex-wrap items-center gap-2.5 bg-slate-50 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800/90 rounded-xl px-4 py-2.5 w-fit">
          <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 tabular-nums pr-1">
            Next poll: <strong className="text-slate-900 dark:text-white">{paused ? "Paused" : `${countdown}s`}</strong>
          </span>
          <select
            value={pollIntervalSec}
            onChange={(e) => {
              const sec = Number(e.target.value);
              setPollIntervalSec(sec);
              setCountdown(sec);
            }}
            className="bg-white dark:bg-[#0b1220] border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs sm:text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value={15}>Every 15s</option>
            <option value={30}>Every 30s</option>
            <option value={60}>Every 60s</option>
          </select>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300/80 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition"
          >
            {paused ? "Resume" : "Pause"}
          </button>
          <button
            type="button"
            onClick={() => refreshLive(true)}
            className="px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition"
          >
            Refresh Now
          </button>
        </div>
      </section>

      {/* Nifty 50 BTST Position Engine Card */}
      <section className="bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-6 sm:p-7 space-y-6 shadow-sm dark:shadow-xl dark:shadow-black/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Nifty 50 BTST Position Engine
            </div>
            <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
              Buy Today, Sell Tomorrow (Live Model)
            </h3>
          </div>
          <span className="inline-flex items-center px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/40 self-start sm:self-auto">
            {prediction.signal}
          </span>
        </div>

        {/* 4 KPI Boxes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-50 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Composite Score</div>
            <div
              className={`text-2xl sm:text-3xl font-bold tabular-nums mt-1.5 ${
                prediction.score >= 10
                  ? "text-emerald-600 dark:text-emerald-400"
                  : prediction.score > -25
                  ? "text-amber-600 dark:text-amber-300"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {prediction.score >= 0 ? "+" : ""}
              {prediction.score} / 100
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Entry / Support</div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums mt-1.5">
              {entryLow.toLocaleString("en-IN")}–{entryHigh.toLocaleString("en-IN")}
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Target Zone</div>
            <div className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1.5">
              {targetLow.toLocaleString("en-IN")} → {targetHigh.toLocaleString("en-IN")}
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Stop-Loss</div>
            <div className="text-2xl sm:text-3xl font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-1.5">
              {stopLoss.toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        {/* Rationale Callout */}
        <div className="bg-slate-50 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800/90 rounded-xl p-5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <strong className="text-slate-900 dark:text-white">Live Model Context:</strong> Comparing GIFT Nifty (
          {cues.giftNifty.toLocaleString("en-IN")}) against live Nifty 50 spot (
          {cues.baseNifty.toLocaleString("en-IN")}) implies a{" "}
          <span className={prediction.gap >= 0 ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-rose-600 dark:text-rose-400 font-semibold"}>
            {prediction.gap >= 0 ? "+" : ""}
            {prediction.gap.toFixed(1)} pt
          </span>{" "}
          move, weighted with live US S&amp;P 500 ({cues.spPct >= 0 ? "+" : ""}
          {cues.spPct.toFixed(2)}%), India VIX ({cues.indiaVix.toFixed(2)}), and USD/INR (₹
          {cues.usdInr.toFixed(2)}). Use the override inputs below if GIFT Nifty moves after-hours.
        </div>

        {/* Live Cue Override */}
        <div className="bg-slate-50 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800/90 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
              Live Cue Override (Auto-synced from /api/market/live; edit GIFT Nifty if needed)
            </span>
            <button
              type="button"
              onClick={() => {
                setUserEdited(false);
                setCues(liveDefaults);
              }}
              className="text-xs sm:text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300"
            >
              Sync to Live
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { key: "giftNifty" as const, label: "GIFT Nifty", step: 5 },
              { key: "spPct" as const, label: "US S&P %", step: 0.1 },
              { key: "indiaVix" as const, label: "India VIX", step: 0.1 },
              { key: "usdInr" as const, label: "USD / INR (₹)", step: 0.05 },
            ].map((field) => (
              <label key={field.key} className="block text-xs sm:text-sm">
                <span className="text-slate-600 dark:text-slate-400 block mb-1.5">{field.label}</span>
                <input
                  type="number"
                  step={field.step}
                  value={cues[field.key]}
                  onChange={(e) => {
                    const num = parseFloat(e.target.value);
                    if (!Number.isNaN(num)) {
                      setUserEdited(true);
                      setCues((prev) => ({ ...prev, [field.key]: num }));
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0b1220] border border-slate-300 dark:border-slate-700/80 text-slate-900 dark:text-white font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800/80">
            <span className="text-xs text-slate-500">
              Powered by <code className="text-slate-700 dark:text-slate-300">GET /api/market/live</code>,{" "}
              <code className="text-slate-700 dark:text-slate-300">POST /api/predict/btst</code> &amp;{" "}
              <code className="text-slate-700 dark:text-slate-300">POST /api/alerts/send</code>
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {needsAlertSecret && (
                <input
                  type="password"
                  value={alertSecret}
                  onChange={(e) => setAlertSecret(e.target.value)}
                  placeholder="Enter CRON_SECRET"
                  autoComplete="off"
                  className="px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#0b1220] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              )}
              {alertStatus && <span className="text-xs sm:text-sm text-amber-700 dark:text-amber-300">{alertStatus}</span>}
              <button
                type="button"
                disabled={sendingAlert}
                onClick={sendBtstAlert}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300/80 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition"
              >
                {sendingAlert ? "Sending..." : "Send BTST Alert"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* GIFT Nifty Card */}
      <section className="bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-6 sm:p-7 space-y-5 shadow-sm dark:shadow-xl dark:shadow-black/25">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              GIFT NIFTY / SPOT REFERENCE
            </div>
            <div className="flex items-baseline gap-3 mt-1.5 flex-wrap">
              <span className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tabular-nums">
                {cues.giftNifty.toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
              <span className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 tabular-nums">
                Spot Nifty: {cues.baseNifty.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <div className="sm:text-right">
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Implied Nifty Gap</div>
            <div
              className={`text-lg sm:text-xl font-bold tabular-nums mt-0.5 ${
                prediction.gap >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {prediction.gap >= 0 ? "+" : ""}
              {prediction.gap.toFixed(2)} pts ({impliedGapPct >= 0 ? "+" : ""}
              {impliedGapPct.toFixed(2)}%)
            </div>
          </div>
        </div>

        {/* Gap Meter */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
            <span>Gap Down (&lt;-50)</span>
            <span>Flat (-50..+50)</span>
            <span>Mod Gap-Up (+50..+150)</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Strong (&gt;+150)</span>
          </div>
          <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${meterFillPct}%` }}
            />
          </div>
        </div>

        {/* GIFT Nifty Chart */}
        <div className="relative h-60 pt-2">
          <Line
            data={{
              labels: GIFT_NIFTY_SERIES.labels,
              datasets: [
                {
                  data: [...GIFT_NIFTY_SERIES.values.slice(0, -1), cues.giftNifty],
                  borderColor: "#f59e0b",
                  backgroundColor: "rgba(245, 158, 11, 0.12)",
                  borderWidth: 2,
                  fill: true,
                  tension: 0.3,
                  pointRadius: 3,
                  pointBackgroundColor: "#fbbf24",
                },
              ],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: {
                  ticks: { font: { size: 11 }, color: isDark ? "#64748b" : "#475569" },
                  grid: { color: isDark ? "rgba(30, 41, 59, 0.35)" : "rgba(148, 163, 184, 0.2)" },
                },
                y: {
                  ticks: { maxTicksLimit: 5, font: { size: 11 }, color: isDark ? "#64748b" : "#475569" },
                  grid: { color: isDark ? "rgba(30, 41, 59, 0.55)" : "rgba(148, 163, 184, 0.25)" },
                },
              },
            }}
          />
        </div>
      </section>

      <WhatsAppDigestCard giftNifty={cues.giftNifty} />
    </div>
  );
}
