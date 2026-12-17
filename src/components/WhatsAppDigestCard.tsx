"use client";

import { useState } from "react";

export function WhatsAppDigestCard({ giftNifty }: { giftNifty?: number }) {
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [providerLabel, setProviderLabel] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handlePreview = async () => {
    setLoadingPreview(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/alerts/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun: true, giftNifty }),
      });
      const data = await res.json();
      if (data.message) {
        setPreviewText(data.message);
        setProviderLabel(
          data.configured
            ? `Provider ready: ${String(data.provider).toUpperCase()}`
            : "Provider pending: add CALLMEBOT_API_KEY in .env.local"
        );
      } else {
        setStatusMsg({ ok: false, text: data.error || "Unable to preview digest." });
      }
    } catch {
      setStatusMsg({ ok: false, text: "Failed to reach /api/alerts/daily." });
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSend = async () => {
    setSending(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/alerts/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ giftNifty }),
      });
      const data = await res.json();
      if (res.ok && data.sent) {
        setPreviewText(data.message);
        setStatusMsg({
          ok: true,
          text: `Sent daily BTST + Swing digest to +91 8329532226 via ${String(data.provider).toUpperCase()} (${data.chunks} msg).`,
        });
      } else {
        if (data.previewMessage) setPreviewText(data.previewMessage);
        setStatusMsg({ ok: false, text: data.error || "Failed to send WhatsApp message." });
      }
    } catch {
      setStatusMsg({ ok: false, text: "Network error while calling /api/alerts/daily." });
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-5 sm:p-6 space-y-3 shadow-sm dark:shadow-lg dark:shadow-black/20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              📲 Daily WhatsApp Digest (BTST + Swing Trade Sheet)
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 tabular-nums">
              +91 8329532226
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Compiles live Nifty 50 BTST call + all 6 Swing Trade setups with live CMP, Buy Zone, Target, and SL. Automated Mon–Fri at 3:00 PM IST via GitHub Actions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loadingPreview}
            onClick={handlePreview}
            className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition"
          >
            {loadingPreview ? "Loading..." : "Preview Message"}
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={handleSend}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition"
          >
            {sending ? "Sending..." : "Send to WhatsApp Now"}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border ${
            statusMsg.ok
              ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
              : "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {previewText && (
        <div className="bg-slate-50 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
          {providerLabel && (
            <div className="text-xs font-medium text-indigo-700 dark:text-indigo-300">{providerLabel}</div>
          )}
          <pre className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
            {previewText}
          </pre>
        </div>
      )}
    </section>
  );
}
