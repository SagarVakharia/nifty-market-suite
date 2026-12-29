"use client";

import { motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Line } from "react-chartjs-2";
import { ensureChartsRegistered } from "@/components/ChartRegistry";
import {
  AnimatedNumber,
  LivePulseDot,
  RevealSection,
  TiltCard3D,
} from "@/components/MotionPrimitives";
import { useTheme } from "@/components/ThemeProvider";
import { cachedJsonFetch } from "@/lib/clientApiCache";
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
  const [liveReady, setLiveReady] = useState(false);
  const lastPredictedBodyRef = useRef<string | null>(null);

  const fetchPrediction = useCallback(async (inputs: LiveCues) => {
    const body = JSON.stringify(inputs);
    if (lastPredictedBodyRef.current === body) return;
    lastPredictedBodyRef.current = body;
    try {
      const res = await fetch("/api/predict/btst", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.score === "number") {
          setPrediction(data);
          return;
        }
      }
      if (lastPredictedBodyRef.current === body) {
        lastPredictedBodyRef.current = null;
      }
    } catch {
      if (lastPredictedBodyRef.current === body) {
        lastPredictedBodyRef.current = null;
      }
    }
  }, []);

  const refreshLive = useCallback(
    async (force = false) => {
      try {
        const data = await cachedJsonFetch<{
          source?: "live" | "snapshot";
          fx?: { rate?: number };
          indices?: {
            nifty?: { price?: number; pct1D?: number };
            vix?: { price?: number };
            sp500?: { pct1D?: number };
          };
        }>("/api/market/live", { ttlMs: 25_000, force });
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
        }
      } catch {
        // keep existing state; liveReady still allows initial prediction
      } finally {
        setLiveReady(true);
      }
      setCountdown(pollIntervalSec);
    },
    [pollIntervalSec, userEdited]
  );

  useEffect(() => {
    refreshLive(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!liveReady) return;
    const timer = setTimeout(() => {
      fetchPrediction(cues);
    }, 150);
    return () => clearTimeout(timer);
  }, [cues, fetchPrediction, liveReady]);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      setCountdown((prev) => {
        if (prev <= 1) {
          refreshLive(false);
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
    <div className="space-y-6">
      {/* Code-XII Title Header + Poll Bar */}
      <RevealSection className="flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                BTST &amp; GIFT Nifty Command Center
              </h1>
              <span
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${
                  paused
                    ? "bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-500/30"
                    : "bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 border-emerald-500/30"
                }`}
              >
                <LivePulseDot color={paused ? "amber" : "emerald"} />
                {paused ? "Auto-Refresh Paused" : "Live Auto-Refresh Active"}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-800/80 dark:text-cyan-100/75 mt-1 tabular-nums">
              Nifty 50{" "}
              <strong className="text-slate-950 dark:text-white">
                {liveMeta.niftyPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </strong>{" "}
              ({liveMeta.niftyPct >= 0 ? "+" : ""}
              {liveMeta.niftyPct.toFixed(2)}%) · VIX {liveMeta.vixPrice.toFixed(2)} · USD/INR ₹
              {liveMeta.fxRate.toFixed(4)} · {liveMeta.fxTime}
            </p>
          </div>

          {/* Compact Glass Poll Controls */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 glass-pill-track rounded-2xl sm:rounded-full px-3 py-1.5 w-fit shrink-0">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200 tabular-nums px-1.5">
              Poll: <strong>{paused ? "Paused" : `${countdown}s`}</strong>
            </span>
            <select
              value={pollIntervalSec}
              onChange={(e) => {
                const sec = Number(e.target.value);
                setPollIntervalSec(sec);
                setCountdown(sec);
              }}
              className="bg-transparent text-slate-900 dark:text-white text-xs font-semibold rounded-full px-2 py-1 focus:outline-none"
            >
              <option value={15} className="text-slate-900">15s</option>
              <option value={30} className="text-slate-900">30s</option>
              <option value={60} className="text-slate-900">60s</option>
            </select>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="px-3 py-1 rounded-full text-xs font-semibold glass-subcard text-slate-800 dark:text-slate-100 hover:bg-white/80 dark:hover:bg-slate-800/80 transition"
            >
              {paused ? "Resume" : "Pause"}
            </button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => refreshLive(true)}
              className="glass-cta-dark px-3.5 py-1 rounded-full text-xs font-semibold transition"
            >
              ↻ Refresh
            </motion.button>
          </div>
        </div>
      </RevealSection>

      {/* Nifty 50 BTST Position Engine Card */}
      <RevealSection delay={0.08} className="glass-card rounded-[24px] p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
              Nifty 50 BTST Position Engine
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
              Buy Today, Sell Tomorrow (Live Model)
            </h2>
          </div>
          <span className="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 self-start sm:self-auto">
            {prediction.signal}
          </span>
        </div>

        {/* 4 Ice-Glass KPI Boxes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <TiltCard3D
            delay={0.04}
            maxTilt={6}
            glow={prediction.score >= 10 ? "emerald" : prediction.score > -25 ? "amber" : "rose"}
            className="h-full glass-subcard rounded-[20px] p-4 sm:p-5"
          >
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Composite Score</div>
            <div
              className={`text-2xl sm:text-3xl font-bold mt-1.5 ${
                prediction.score >= 10
                  ? "text-emerald-600 dark:text-emerald-400"
                  : prediction.score > -25
                  ? "text-amber-600 dark:text-amber-300"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              <AnimatedNumber
                value={prediction.score}
                prefix={prediction.score >= 0 ? "+" : ""}
                suffix=" / 100"
              />
            </div>
          </TiltCard3D>

          <TiltCard3D delay={0.09} maxTilt={6} glow="cyan" className="h-full glass-subcard rounded-[20px] p-4 sm:p-5">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Entry / Support</div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums mt-1.5">
              {entryLow.toLocaleString("en-IN")}–{entryHigh.toLocaleString("en-IN")}
            </div>
          </TiltCard3D>

          <TiltCard3D delay={0.14} maxTilt={6} glow="emerald" className="h-full glass-subcard rounded-[20px] p-4 sm:p-5">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Target Zone</div>
            <div className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1.5">
              {targetLow.toLocaleString("en-IN")} → {targetHigh.toLocaleString("en-IN")}
            </div>
          </TiltCard3D>

          <TiltCard3D delay={0.19} maxTilt={6} glow="rose" className="h-full glass-subcard rounded-[20px] p-4 sm:p-5">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Stop-Loss</div>
            <div className="text-2xl sm:text-3xl font-bold text-rose-600 dark:text-rose-400 mt-1.5">
              <AnimatedNumber value={stopLoss} />
            </div>
          </TiltCard3D>
        </div>

        {/* Rationale Callout */}
        <div className="glass-subcard rounded-2xl p-4 sm:p-5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <strong className="text-slate-900 dark:text-white">Live Model Context:</strong> Comparing GIFT Nifty (
          {cues.giftNifty.toLocaleString("en-IN")}) against live Nifty 50 spot (
          {cues.baseNifty.toLocaleString("en-IN")}) implies a{" "}
          <span className={prediction.gap >= 0 ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-rose-600 dark:text-rose-400 font-semibold"}>
            {prediction.gap >= 0 ? "+" : ""}
            {prediction.gap.toFixed(1)} pt
          </span>{" "}
          move, weighted with live US S&amp;P 500 ({cues.spPct >= 0 ? "+" : ""}
          {cues.spPct.toFixed(2)}%), India VIX ({cues.indiaVix.toFixed(2)}), and USD/INR (₹
          {cues.usdInr.toFixed(2)}). Override inputs below if GIFT Nifty moves after-hours.
        </div>

        {/* Live Cue Override */}
        <div className="glass-subcard rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
              Live Cue Override (Auto-synced from /api/market/live)
            </span>
            <button
              type="button"
              onClick={() => {
                setUserEdited(false);
                setCues(liveDefaults);
              }}
              className="text-xs sm:text-sm font-semibold text-sky-700 dark:text-sky-300 hover:underline"
            >
              Sync to Live
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              { key: "giftNifty" as const, label: "GIFT Nifty", step: 5 },
              { key: "spPct" as const, label: "US S&P %", step: 0.1 },
              { key: "indiaVix" as const, label: "India VIX", step: 0.1 },
              { key: "usdInr" as const, label: "USD / INR (₹)", step: 0.05 },
            ].map((field) => (
              <label key={field.key} className="block text-xs sm:text-sm">
                <span className="text-slate-600 dark:text-slate-300 block mb-1.5 font-medium">{field.label}</span>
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
                  className="w-full px-3.5 py-2 rounded-full glass-pill-track text-slate-900 dark:text-white font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-900/10 dark:border-white/10">
            <span className="text-xs text-slate-600 dark:text-slate-400">
              Powered by <code className="text-slate-800 dark:text-slate-200">GET /api/market/live</code>,{" "}
              <code className="text-slate-800 dark:text-slate-200">POST /api/predict/btst</code> &amp;{" "}
              <code className="text-slate-800 dark:text-slate-200">POST /api/alerts/send</code>
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {needsAlertSecret && (
                <input
                  type="password"
                  value={alertSecret}
                  onChange={(e) => setAlertSecret(e.target.value)}
                  placeholder="Enter CRON_SECRET"
                  autoComplete="off"
                  className="px-3.5 py-1.5 rounded-full text-xs glass-pill-track text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              )}
              {alertStatus && <span className="text-xs sm:text-sm font-medium text-amber-700 dark:text-amber-300">{alertStatus}</span>}
              <button
                type="button"
                disabled={sendingAlert}
                onClick={sendBtstAlert}
                className="glass-cta-dark px-4 py-2 rounded-full text-xs sm:text-sm font-semibold disabled:opacity-50 transition"
              >
                {sendingAlert ? "Sending..." : "Send BTST Alert"}
              </button>
            </div>
          </div>
        </div>
      </RevealSection>

      {/* GIFT Nifty Card */}
      <RevealSection delay={0.14} className="glass-card rounded-[24px] p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
              GIFT NIFTY / SPOT REFERENCE
            </div>
            <div className="flex items-baseline gap-3 mt-1.5 flex-wrap">
              <span className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
                <AnimatedNumber value={cues.giftNifty} decimals={2} />
              </span>
              <span className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                Spot Nifty: {cues.baseNifty.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <div className="sm:text-right">
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">Implied Nifty Gap</div>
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
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
            <span>Gap Down (&lt;-50)</span>
            <span>Flat (-50..+50)</span>
            <span>Mod Gap-Up (+50..+150)</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">Strong (&gt;+150)</span>
          </div>
          <div className="h-3 w-full rounded-full glass-subcard overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${meterFillPct}%` }}
              transition={{ type: "spring", stiffness: 120, damping: 20 }}
              className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-sky-500"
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
                  borderColor: "#0ea5e9",
                  backgroundColor: "rgba(14, 165, 233, 0.16)",
                  borderWidth: 2.5,
                  fill: true,
                  tension: 0.3,
                  pointRadius: 3,
                  pointBackgroundColor: "#38bdf8",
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
                  ticks: { font: { size: 11 }, color: isDark ? "#94a3b8" : "#475569" },
                  grid: { color: isDark ? "rgba(125, 211, 252, 0.08)" : "rgba(15, 23, 42, 0.06)" },
                },
                y: {
                  ticks: { maxTicksLimit: 5, font: { size: 11 }, color: isDark ? "#94a3b8" : "#475569" },
                  grid: { color: isDark ? "rgba(125, 211, 252, 0.12)" : "rgba(15, 23, 42, 0.07)" },
                },
              },
            }}
          />
        </div>
      </RevealSection>

      <WhatsAppDigestCard giftNifty={cues.giftNifty} />
    </div>
  );
}
