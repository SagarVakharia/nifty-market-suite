import { getLiveMarketOverview, getLiveResearch } from "@/lib/liveMarket";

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

  const swingLines = research.swingSetups.map((s) => {
    const up = s.upsidePct >= 0 ? `+${s.upsidePct}%` : `${s.upsidePct}%`;
    return `• *${s.ticker}* ₹${s.cmp.toFixed(2)} | Buy ${s.buyZone} | Tgt ₹${s.target} (${up}) | SL ₹${s.stopLoss}`;
  });

  const message = [
    `📊 *Nifty & Swing Daily Brief* (${istNow} IST)`,
    ``,
    `🇮🇳 *BTST CALL: ${btst.signal}*`,
    `• Nifty Spot: ${nifty.toLocaleString("en-IN", { minimumFractionDigits: 2 })} | VIX: ${vix.toFixed(2)} | USD/INR: ₹${fxRate.toFixed(2)}`,
    `• Score: ${btst.score >= 0 ? "+" : ""}${btst.score}/100 | GIFT/Ref: ${giftNifty.toLocaleString("en-IN")} (${btst.gap >= 0 ? "+" : ""}${btst.gap.toFixed(1)} pts)`,
    `• Entry: ${btst.entryLow}–${btst.entryHigh} | Target: ${btst.targetLow}–${btst.targetHigh} | SL: ${btst.stopLoss}`,
    ``,
    `⚡ *SWING TRADE SHEET (2–10D)*`,
    ...swingLines,
    ``,
    `_Educational market tracker · Nifty & Portfolio Suite_`,
  ].join("\n");

  return {
    message,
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
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    providers.push("telegram");
  }
  if (process.env.CALLMEBOT_API_KEY && (process.env.CALLMEBOT_PHONE || process.env.ALERT_TO_NUMBER)) {
    providers.push("callmebot");
  }
  if (process.env.META_WA_TOKEN && process.env.META_WA_PHONE_ID && (process.env.META_WA_TO || process.env.ALERT_TO_NUMBER)) {
    providers.push("meta");
  }
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM &&
    process.env.ALERT_TO_NUMBER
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

function splitChunks(text: string, maxLen = 1400): string[] {
  if (text.length <= maxLen) return [text];
  const lines = text.split("\n");
  const chunks: string[] = [];
  let current = "";
  for (const line of lines) {
    const next = current ? `${current}\n${line}` : line;
    if (next.length > maxLen && current) {
      chunks.push(current);
      current = line;
    } else {
      current = next;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function toPlainTelegramText(text: string): string {
  return text.replace(/\*([^*]+)\*/g, "$1").replace(/^_(.+)_$/gm, "$1");
}

async function sendToProvider(provider: AlertProvider, message: string): Promise<number> {
  if (provider === "telegram") {
    const token = process.env.TELEGRAM_BOT_TOKEN!;
    const chatId = process.env.TELEGRAM_CHAT_ID!;
    const chunks = splitChunks(toPlainTelegramText(message), 3800);
    for (const chunk of chunks) {
      const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: chunk,
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Telegram API error (${res.status}): ${errText.slice(0, 160)}`);
      }
    }
    return chunks.length;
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

  // Twilio fallback
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const token = process.env.TWILIO_AUTH_TOKEN!;
  const from = process.env.TWILIO_FROM!;
  const to = process.env.ALERT_TO_NUMBER!;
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

export async function dispatchWhatsAppMessage(message: string): Promise<{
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
    totalChunks = await sendToProvider(provider, message);
  }

  return {
    sent: true,
    provider: providers[0],
    providers,
    chunks: totalChunks,
  };
}
