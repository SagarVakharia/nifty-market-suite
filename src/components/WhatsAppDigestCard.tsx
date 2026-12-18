"use client";

import { useState } from "react";

export function WhatsAppDigestCard({ giftNifty }: { giftNifty?: number }) {
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [providerLabel, setProviderLabel] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [alertSecret, setAlertSecret] = useState("");
  const [needsSecret, setNeedsSecret] = useState(false);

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
        const list =
          Array.isArray(data.providers) && data.providers.length > 0
            ? data.providers.map((p: string) => p.toUpperCase()).join(", ")
            : data.provider
            ? String(data.provider).toUpperCase()
            : null;
        setProviderLabel(
          data.configured && list
            ? `Provider(s) ready: ${list}`
            : "Provider pending: add TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID (free) in .env.local"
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
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (alertSecret.trim()) {
        headers["x-alert-secret"] = alertSecret.trim();
      }
      const res = await fetch("/api/alerts/daily", {
        method: "POST",
        headers,
        body: JSON.stringify({ giftNifty }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setNeedsSecret(true);
        setStatusMsg({
          ok: false,
          text: "Alert dispatch is protected by CRON_SECRET. Enter your secret below to send.",
        });
      } else if (res.ok && data.sent) {
        setNeedsSecret(false);
        setPreviewText(data.message);
        const list =
          Array.isArray(data.providers) && data.providers.length > 0
            ? data.providers.map((p: string) => p.toUpperCase()).join(", ")
            : String(data.provider).toUpperCase();
        setStatusMsg({
          ok: true,
          text: `Sent daily BTST + Swing digest & CSV spreadsheet via ${list} (${data.chunks} items).`,
        });
      } else {
        if (data.previewMessage) setPreviewText(data.previewMessage);
        setStatusMsg({ ok: false, text: data.error || "Failed to send alert." });
      }
    } catch {
      setStatusMsg({ ok: false, text: "Network error while calling /api/alerts/daily." });
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="bg-white dark:bg-[#0b1220] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-5 space-y-3 shadow-sm dark:shadow-lg dark:shadow-black/20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              📲 Daily Telegram &amp; WhatsApp Digest (BTST + Swing Spreadsheet)
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 tabular-nums">
              8:45 AM &amp; 3:00 PM IST (Mon–Fri)
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Sends formatted BTST call + all 6 Swing Trade setups with live CMP and attaches a downloadable{" "}
            <code className="text-slate-800 dark:text-slate-300">.csv</code> spreadsheet in Telegram.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/api/alerts/daily?format=csv"
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 dark:bg-indigo-950/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/80 text-indigo-700 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-500/40 transition"
          >
            ⬇ Download Swing CSV
          </a>
          <button
            type="button"
            disabled={loadingPreview}
            onClick={handlePreview}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition"
          >
            {loadingPreview ? "Loading..." : "Preview Message"}
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={handleSend}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition"
          >
            {sending ? "Sending..." : "Send Alert Now"}
          </button>
        </div>
      </div>

      {needsSecret && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-slate-50 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <label htmlFor="digest-secret-input" className="text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0">
            CRON_SECRET:
          </label>
          <input
            id="digest-secret-input"
            type="password"
            value={alertSecret}
            onChange={(e) => setAlertSecret(e.target.value)}
            placeholder="Paste your CRON_SECRET to authorize sending..."
            autoComplete="off"
            className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#0b1220] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      )}

      {statusMsg && (
        <div
          className={`text-xs px-3 py-2 rounded-lg border ${
            statusMsg.ok
              ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300"
              : "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {previewText && (
        <div className="bg-slate-50 dark:bg-[#060a14] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2">
          {providerLabel && (
            <div className="text-[11px] font-medium text-indigo-600 dark:text-indigo-300">{providerLabel}</div>
          )}
          <pre className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-mono leading-relaxed">
            {previewText}
          </pre>
        </div>
      )}
    </section>
  );
}
