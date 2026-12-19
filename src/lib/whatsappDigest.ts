import { getLiveMarketOverview, getLiveResearch } from "@/lib/liveMarket";
import type { ResearchPick } from "@/lib/marketData";

export interface BtstCalculation {
  score: number;
  gap: number;
  signal: string;
  entryLow: number;
  entryHigh: number;
  targetLow: number;
  targetHigh: number;
  stopLoss: number;
}

export function computeBtstCall(params: {
  giftNifty: number;
  spPct: number;
  indiaVix: number;
  usdInr: number;
  baseNifty?: number;
}): BtstCalculation {
  const base = params.baseNifty ?? 25699.3;
  const gap = params.giftNifty - base;
  let score =
    20 +
    Math.max(-40, Math.min(40, gap / 6)) +
    Math.max(-25, Math.min(25, params.spPct * 12)) -
    Math.max(0, (params.indiaVix - 15) * 3) -
    Math.max(-10, Math.min(10, (params.usdInr - 92.5) * 10));
  score = Math.max(-100, Math.min(100, Math.round(score)));
  const signal =
    score >= 45
      ? "BTST LONG · CAUTIOUS BULLISH"
      : score >= 10
      ? "MILD LONG / SCALP ONLY"
      : score > -25
      ? "NO BTST · WAIT FOR OPEN"
      : "BTST SHORT BIAS";

  const entryLow = Math.round(base - 45);
  const entryHigh = Math.round(base + 15);
  const targetLow = Math.round(base + 145);
  const targetHigh = Math.max(targetLow + 50, Math.round(params.giftNifty + 120));
  const stopLoss = Math.round(base - 110);

  return {
    score,
    gap: +gap.toFixed(2),
    signal,
    entryLow,
    entryHigh,
    targetLow,
    targetHigh,
    stopLoss,
  };
}

function csvCell(value: string | number): string {
  let s = String(value);
  if (/^[=@\t\r]/.test(s) || /^[+-](?![0-9.])/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildSwingCsv(picks: ResearchPick[]): string {
  const headers = [
    "Ticker",
    "Company",
    "Sector",
    "Horizon",
    "Live CMP (INR)",
    "Buy Zone",
    "Target (INR)",
    "Stop-Loss (INR)",
    "Upside (%)",
    "R:R",
    "Thesis",
  ];
  const rows = picks.map((p) =>
    [
      p.ticker,
      p.name,
      p.sector,
      p.horizon,
      p.cmp.toFixed(2),
      p.buyZone,
      p.target,
      p.stopLoss,
      `${p.upsidePct >= 0 ? "+" : ""}${p.upsidePct}%`,
      p.rr,
      p.thesis,
    ]
      .map(csvCell)
      .join(",")
  );
  return [headers.join(","), ...rows].join("\r\n");
}

function escHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getIstSessionLabel(): string {
  const hourStr = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    hour12: false,
  }).format(new Date());
  const hour = Number(hourStr);
  if (hour < 12) return "Morning Pre-Market Brief";
  if (hour < 16) return "2:45 PM Closing & BTST Brief";
  return "After-Hours Market Brief";
}

export async function buildDailyDigest(giftNiftyOverride?: number) {
  const [overview, research] = await Promise.all([
    getLiveMarketOverview(true),
    getLiveResearch(true),
  ]);

  const nifty = overview.indices.nifty.price;
  const vix = overview.indices.vix.price;
  const spPct = overview.indices.sp500.pct1D;
  const fxRate = overview.fx.rate;
  const giftNifty = giftNiftyOverride ?? Math.round(nifty);

  const btst = computeBtstCall({
    giftNifty,
    spPct,
    indiaVix: vix,
    usdInr: fxRate,
    baseNifty: nifty,
  });

  const istNow = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());

  const isoDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  const sessionLabel = getIstSessionLabel();

  const plainCards = research.swingSetups.map((s) => {
    const up = s.upsidePct >= 0 ? `+${s.upsidePct}%` : `${s.upsidePct}%`;
    return [
      `▸ ${s.ticker}  (${s.sector})`,
      `   CMP: ₹${s.cmp.toFixed(2)}   |   Upside: ${up}   |   R:R: ${s.rr}`,
      `   Buy: ${s.buyZone}   |   Tgt: ₹${s.target}   |   SL: ₹${s.stopLoss}`,
    ].join("\n");
  });

  const message = [
    `📊 NIFTY & SWING BRIEF — ${sessionLabel.toUpperCase()}`,
    `🕒 ${istNow} IST`,
    ``,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `🇮🇳 BTST CALL: ${btst.signal}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `Nifty 50 : ${nifty.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
    `India VIX: ${vix.toFixed(2)}   |   USD/INR: ₹${fxRate.toFixed(2)}`,
    `Score    : ${btst.score >= 0 ? "+" : ""}${btst.score} / 100   |   GIFT Ref: ${giftNifty.toLocaleString("en-IN")} (${btst.gap >= 0 ? "+" : ""}${btst.gap.toFixed(1)} pts)`,
    `Entry    : ${btst.entryLow} – ${btst.entryHigh}`,
    `Target   : ${btst.targetLow} – ${btst.targetHigh}`,
    `Stop-Loss: ${btst.stopLoss}`,
    ``,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `⚡ SWING TRADE SHEET (2–10 DAYS)`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    ``,
    plainCards.join("\n\n"),
    ``,
    `📎 Live CSV spreadsheet attached below.`,
    `Educational tracker · Nifty & Portfolio Suite`,
  ].join("\n");

  const htmlCards = research.swingSetups.map((s) => {
    const up = s.upsidePct >= 0 ? `+${s.upsidePct}%` : `${s.upsidePct}%`;
    return [
      `<b>▸ ${escHtml(s.ticker)}</b>  <i>(${escHtml(s.sector)})</i>`,
      `<pre>CMP: ₹${s.cmp.toFixed(2)}  |  Upside: ${up}  |  R:R: ${escHtml(s.rr)}\nBuy: ${escHtml(s.buyZone)}  |  Tgt: ₹${s.target}  |  SL: ₹${s.stopLoss}</pre>`,
    ].join("\n");
  });

  const telegramHtml = [
    `📊 <b>NIFTY &amp; SWING DAILY BRIEF</b>`,
    `<i>${escHtml(sessionLabel)} · ${escHtml(istNow)} IST</i>`,
    ``,
    `🇮🇳 <b>BTST CALL: ${escHtml(btst.signal)}</b>`,
    `<pre>Nifty 50 : ${nifty.toLocaleString("en-IN", { minimumFractionDigits: 2 })}\nIndia VIX: ${vix.toFixed(2)}   |   USD/INR: ₹${fxRate.toFixed(2)}\nScore    : ${btst.score >= 0 ? "+" : ""}${btst.score} / 100  |  Ref: ${giftNifty.toLocaleString("en-IN")} (${btst.gap >= 0 ? "+" : ""}${btst.gap.toFixed(1)} pts)\nEntry    : ${btst.entryLow} – ${btst.entryHigh}\nTarget   : ${btst.targetLow} – ${btst.targetHigh}\nStop-Loss: ${btst.stopLoss}</pre>`,
    ``,
    `⚡ <b>SWING TRADE SHEET (2–10 DAYS)</b>`,
    ``,
    htmlCards.join("\n\n"),
    ``,
    `📎 <i>Swing Trade Spreadsheet (.csv) attached below.</i>`,
  ].join("\n");

  const csv = buildSwingCsv(research.swingSetups);
  const csvFilename = `swing-trade-sheet-${isoDate}.csv`;

  return {
    message,
    telegramHtml,
    csv,
    csvFilename,
    btst,
    nifty,
    vix,
    fxRate,
    swingCount: research.swingSetups.length,
    generatedAt: new Date().toISOString(),
  };
}

export type AlertProvider = "telegram" | "callmebot" | "meta" | "twilio";

export function getConfiguredProviders(): AlertProvider[] {
  const providers: AlertProvider[] = [];
  if (process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim()) {
    providers.push("telegram");
  }
  const callmebotPhone = normalizePhoneDigits(
    process.env.CALLMEBOT_PHONE || process.env.ALERT_TO_NUMBER || ""
  );
  if (process.env.CALLMEBOT_API_KEY?.trim() && callmebotPhone.length >= 8) {
    providers.push("callmebot");
  }
  const metaTo = normalizePhoneDigits(
    process.env.META_WA_TO || process.env.ALERT_TO_NUMBER || ""
  );
  if (process.env.META_WA_TOKEN?.trim() && process.env.META_WA_PHONE_ID?.trim() && metaTo.length >= 8) {
    providers.push("meta");
  }
  if (
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
    process.env.TWILIO_AUTH_TOKEN?.trim() &&
    normalizeTwilioAddress(process.env.TWILIO_FROM || "", "from") &&
    normalizeTwilioAddress(process.env.ALERT_TO_NUMBER || "", "to")
  ) {
    providers.push("twilio");
  }
  return providers;
}

export function getConfiguredProvider(): AlertProvider | null {
  return getConfiguredProviders()[0] ?? null;
}

function normalizePhoneDigits(raw: string): string {
  return raw.replace(/^whatsapp:/i, "").replace(/[^\d]/g, "");
}

function normalizeTwilioAddress(raw: string, type: "from" | "to"): string {
  const trimmed = raw.trim();
  if (/^whatsapp:/i.test(trimmed)) return trimmed;
  if (type === "from" && /^\+/.test(trimmed)) return `whatsapp:${trimmed}`;
  if (type === "to" && /^\+/.test(trimmed)) return `whatsapp:${trimmed}`;
  const digits = normalizePhoneDigits(trimmed);
  return digits ? `whatsapp:+${digits}` : "";
}

function splitChunks(text: string, maxLen = 1400): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let current = "";
  for (const line of text.split("\n")) {
    const lineParts =
      line.length > maxLen ? line.match(new RegExp(`.{1,${maxLen}}`, "g")) ?? [line] : [line];
    for (const part of lineParts) {
      const separator = current ? "\n" : "";
      const next = `${current}${separator}${part}`;
      if (next.length > maxLen) {
        if (current) chunks.push(current);
        current = part;
      } else {
        current = next;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export interface AlertDispatchOptions {
  telegramHtml?: string;
  csvContent?: string;
  csvFilename?: string;
}

async function sendToProvider(
  provider: AlertProvider,
  message: string,
  options?: AlertDispatchOptions
): Promise<number> {
  if (provider === "telegram") {
    const token = process.env.TELEGRAM_BOT_TOKEN!;
    const chatId = process.env.TELEGRAM_CHAT_ID!;
    const useHtml = Boolean(options?.telegramHtml);
    const bodyText = options?.telegramHtml || message;
    const chunks = splitChunks(bodyText, 3800);

    for (const chunk of chunks) {
      const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: chunk,
          ...(useHtml ? { parse_mode: "HTML" } : {}),
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Telegram API error (${res.status}): ${errText.slice(0, 160)}`);
      }
    }

    if (options?.csvContent) {
      const form = new FormData();
      form.append("chat_id", chatId);
      form.append("caption", "📊 Live Swing Trade Spreadsheet (open in Excel / Google Sheets)");
      form.append(
        "document",
        new Blob([options.csvContent], { type: "text/csv;charset=utf-8" }),
        options.csvFilename || "swing-trade-sheet.csv"
      );
      const docRes = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendDocument`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(12000),
      });
      if (!docRes.ok) {
        const errText = await docRes.text();
        throw new Error(`Telegram sendDocument error (${docRes.status}): ${errText.slice(0, 160)}`);
      }
    }

    return chunks.length + (options?.csvContent ? 1 : 0);
  }

  const chunks = splitChunks(message, 1400);

  if (provider === "callmebot") {
    const phone = normalizePhoneDigits(process.env.CALLMEBOT_PHONE || process.env.ALERT_TO_NUMBER || "");
    const apiKey = process.env.CALLMEBOT_API_KEY!;
    for (const chunk of chunks) {
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
        phone
      )}&text=${encodeURIComponent(chunk)}&apikey=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, { method: "GET", signal: AbortSignal.timeout(12000) });
      const bodyText = await res.text();
      if (!res.ok || /error/i.test(bodyText)) {
        throw new Error(`CallMeBot error: ${bodyText.slice(0, 140)}`);
      }
    }
    return chunks.length;
  }

  if (provider === "meta") {
    const token = process.env.META_WA_TOKEN!;
    const phoneId = process.env.META_WA_PHONE_ID!;
    const to = normalizePhoneDigits(process.env.META_WA_TO || process.env.ALERT_TO_NUMBER || "");
    for (const chunk of chunks) {
      const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: { body: chunk },
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Meta WhatsApp API error (${res.status}): ${errText.slice(0, 160)}`);
      }
    }
    return chunks.length;
  }

  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const token = process.env.TWILIO_AUTH_TOKEN!;
  const from = normalizeTwilioAddress(process.env.TWILIO_FROM!, "from");
  const to = normalizeTwilioAddress(process.env.ALERT_TO_NUMBER!, "to");
  if (!from || !to) {
    throw new Error("Twilio FROM and ALERT_TO_NUMBER must be configured with valid WhatsApp addresses.");
  }
  for (const chunk of chunks) {
    const form = new URLSearchParams({ From: from, To: to, Body: chunk });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64"),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
        signal: AbortSignal.timeout(12000),
      }
    );
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Twilio error (${res.status}): ${errText.slice(0, 160)}`);
    }
  }
  return chunks.length;
}

export async function dispatchWhatsAppMessage(
  message: string,
  options?: AlertDispatchOptions
): Promise<{
  sent: true;
  provider: AlertProvider;
  providers: AlertProvider[];
  chunks: number;
}> {
  const providers = getConfiguredProviders();
  if (providers.length === 0) {
    throw new Error(
      "No alert provider configured. Add TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID (free) or WhatsApp credentials in .env.local."
    );
  }

  let totalChunks = 0;
  for (const provider of providers) {
    totalChunks += await sendToProvider(provider, message, options);
  }

  return {
    sent: true,
    provider: providers[0],
    providers,
    chunks: totalChunks,
  };
}
