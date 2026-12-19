const SWING_BASE = [
  { ticker: "TEXRAIL", sym: "TEXRAIL.NS", name: "Texmaco Rail & Engineering", sector: "Railways & Infra", horizon: "2–10D", rr: "1.9x", cmp: 124.85, buyZone: "₹122–125", target: 138, stopLoss: 118, thesis: "Volume breakout above 20-DMA with fresh wagon order momentum." },
  { ticker: "GOKEX", sym: "GOKEX.NS", name: "Gokaldas Exports Ltd", sector: "Textiles", horizon: "2–10D", rr: "1.7x", cmp: 793.65, buyZone: "₹780–798", target: 865, stopLoss: 752, thesis: "Follow-through strength supported by US apparel restocking & rupee tailwind." },
  { ticker: "DWARKESH", sym: "DWARKESH.NS", name: "Dwarikesh Sugar Industries", sector: "Consumer & Agri", horizon: "2–10D", rr: "1.9x", cmp: 49.42, buyZone: "₹48.20–49.60", target: 54.5, stopLoss: 46.8, thesis: "Momentum reversal from multi-week base on ethanol optimism." },
  { ticker: "CHOICEIN", sym: "CHOICEIN.NS", name: "Choice International Ltd", sector: "Financial Services", horizon: "2–10D", rr: "1.7x", cmp: 770.45, buyZone: "₹758–774", target: 830, stopLoss: 735, thesis: "Tight consolidation near highs with rising relative strength." },
  { ticker: "NMDC", sym: "NMDC.NS", name: "NMDC Ltd", sector: "Metals & Mining", horizon: "2–10D", rr: "1.7x", cmp: 67.96, buyZone: "₹66–67.50", target: 74, stopLoss: 64.5, thesis: "Dip-buy zone near support; base metals & China stimulus rebound play." },
  { ticker: "BEL", sym: "BEL.NS", name: "Bharat Electronics Ltd", sector: "Defence & Power", horizon: "2–10D", rr: "1.7x", cmp: 411.45, buyZone: "₹405–412", target: 438, stopLoss: 396, thesis: "Defence order wins & strong institutional bid." },
];

async function fetchYahooQuote(symbol) {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=1d`,
      { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return null;
    const j = await res.json();
    const r = j?.chart?.result?.[0];
    const meta = r?.meta;
    const closes = (r?.indicators?.quote?.[0]?.close || []).filter((x) => typeof x === "number");
    const price = typeof meta?.regularMarketPrice === "number" ? meta.regularMarketPrice : closes.at(-1);
    const prev = closes.length >= 2 ? closes[closes.length - 2] : meta?.chartPreviousClose ?? price;
    if (typeof price !== "number") return null;
    const pct1D = prev > 0 ? ((price - prev) / prev) * 100 : 0;
    return { price: +price.toFixed(2), pct1D: +pct1D.toFixed(2) };
  } catch {
    return null;
  }
}

async function fetchUsdInr() {
  try {
    const res = await fetch(process.env.FX_API_URL || "https://open.er-api.com/v6/latest/USD", {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return 92.21;
    const j = await res.json();
    const inr = Number(j?.rates?.INR);
    if (Number.isFinite(inr) && inr > 50 && inr < 150) return +inr.toFixed(2);
  } catch {
    // ignore
  }
  return 92.21;
}

function computeBtst({ giftNifty, spPct, indiaVix, usdInr, baseNifty }) {
  const gap = giftNifty - baseNifty;
  let score =
    20 +
    Math.max(-40, Math.min(40, gap / 6)) +
    Math.max(-25, Math.min(25, spPct * 12)) -
    Math.max(0, (indiaVix - 15) * 3) -
    Math.max(-10, Math.min(10, (usdInr - 92.5) * 10));
  score = Math.max(-100, Math.min(100, Math.round(score)));
  const signal =
    score >= 45
      ? "BTST LONG · CAUTIOUS BULLISH"
      : score >= 10
      ? "MILD LONG / SCALP ONLY"
      : score > -25
      ? "NO BTST · WAIT FOR OPEN"
      : "BTST SHORT BIAS";
  return {
    score,
    gap: +gap.toFixed(1),
    signal,
    entryLow: Math.round(baseNifty - 45),
    entryHigh: Math.round(baseNifty + 15),
    targetLow: Math.round(baseNifty + 145),
    targetHigh: Math.max(Math.round(baseNifty + 195), Math.round(giftNifty + 120)),
    stopLoss: Math.round(baseNifty - 110),
  };
}

function csvCell(value) {
  let s = String(value);
  if (/^[=@\t\r]/.test(s) || /^[+-](?![0-9.])/.test(s)) {
    s = `'${s}`;
  }
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function buildSwingCsv(rowsData) {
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
  const rows = rowsData.map((p) =>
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

function escHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizeTwilioAddress(raw, type) {
  const trimmed = String(raw || "").trim();
  if (/^whatsapp:/i.test(trimmed)) return trimmed;
  const digits = trimmed.replace(/[^\d]/g, "");
  if (!digits) return "";
  if (type === "from" || /^\+/.test(trimmed)) return `whatsapp:+${digits}`;
  return `whatsapp:+${digits}`;
}

function getIstSessionLabel() {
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

function splitChunks(text, maxLen = 1400) {
  if (text.length <= maxLen) return [text];
  const lines = text.split("\n");
  const chunks = [];
  let cur = "";
  for (const l of lines) {
    const lineParts = l.length > maxLen ? l.match(new RegExp(`.{1,${maxLen}}`, "g")) ?? [l] : [l];
    for (const part of lineParts) {
      const nxt = cur ? `${cur}\n${part}` : part;
      if (nxt.length > maxLen) {
        if (cur) chunks.push(cur);
        cur = part;
      } else {
        cur = nxt;
      }
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

async function sendAlerts({ plainMessage, telegramHtml, csvContent, csvFilename }) {
  const sentProviders = [];

  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    const chunks = splitChunks(telegramHtml, 3800);
    for (const chunk of chunks) {
      const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: chunk,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw new Error(`Telegram failed (${res.status}): ${await res.text()}`);
    }

    const form = new FormData();
    form.append("chat_id", chatId);
    form.append("caption", "📊 Live Swing Trade Spreadsheet (open in Excel / Google Sheets)");
    form.append("document", new Blob([csvContent], { type: "text/csv;charset=utf-8" }), csvFilename);
    const docRes = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendDocument`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(12000),
    });
    if (!docRes.ok) throw new Error(`Telegram sendDocument failed (${docRes.status}): ${await docRes.text()}`);

    sentProviders.push({ provider: "telegram", items: chunks.length + 1 });
  }

  const chunks = splitChunks(plainMessage, 1400);

  if (process.env.CALLMEBOT_API_KEY) {
    const phone = (process.env.CALLMEBOT_PHONE || process.env.ALERT_TO_NUMBER || "").replace(/[^\d]/g, "");
    if (phone.length < 8) {
      throw new Error("CALLMEBOT_PHONE (or ALERT_TO_NUMBER) must be set to a valid phone number.");
    }
    for (const chunk of chunks) {
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
        phone
      )}&text=${encodeURIComponent(chunk)}&apikey=${encodeURIComponent(process.env.CALLMEBOT_API_KEY)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
      const text = await res.text();
      if (!res.ok || /error/i.test(text)) {
        throw new Error(`CallMeBot failed: ${text.slice(0, 150)}`);
      }
    }
    sentProviders.push({ provider: "callmebot", items: chunks.length });
  }

  if (process.env.META_WA_TOKEN && process.env.META_WA_PHONE_ID) {
    const to = (process.env.META_WA_TO || process.env.ALERT_TO_NUMBER || "").replace(/[^\d]/g, "");
    if (to.length < 8) {
      throw new Error("META_WA_TO (or ALERT_TO_NUMBER) must be set to a valid phone number.");
    }
    for (const chunk of chunks) {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(process.env.META_WA_PHONE_ID)}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.META_WA_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to,
            type: "text",
            text: { body: chunk },
          }),
          signal: AbortSignal.timeout(12000),
        }
      );
      if (!res.ok) throw new Error(`Meta API failed (${res.status}): ${await res.text()}`);
    }
    sentProviders.push({ provider: "meta", items: chunks.length });
  }

  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM &&
    process.env.ALERT_TO_NUMBER
  ) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const from = normalizeTwilioAddress(process.env.TWILIO_FROM, "from");
    const to = normalizeTwilioAddress(process.env.ALERT_TO_NUMBER, "to");
    if (!from || !to) {
      throw new Error("Twilio FROM and ALERT_TO_NUMBER must be configured with valid WhatsApp addresses.");
    }
    for (const chunk of chunks) {
      const form = new URLSearchParams({
        From: from,
        To: to,
        Body: chunk,
      });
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
      if (!res.ok) throw new Error(`Twilio failed (${res.status}): ${await res.text()}`);
    }
    sentProviders.push({ provider: "twilio", items: chunks.length });
  }

  if (sentProviders.length === 0) {
    throw new Error(
      "No alert credentials found (TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID, CALLMEBOT_API_KEY, META_WA_TOKEN, or TWILIO_*)."
    );
  }

  return sentProviders;
}

async function discoverTelegramChatId() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("Set TELEGRAM_BOT_TOKEN in your environment before running --discover-telegram.");
  }
  const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/getUpdates`, {
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`Telegram getUpdates error: ${JSON.stringify(data)}`);
  const chats = (data.result || [])
    .map((u) => u.message?.chat || u.edited_message?.chat)
    .filter(Boolean);
  if (chats.length === 0) {
    console.log("No messages found yet. Open your bot in Telegram, press Start (or send 'hi'), and re-run.");
    return;
  }
  const latest = chats[chats.length - 1];
  console.log(`Found Telegram Chat ID: ${latest.id} (user: ${latest.username || latest.first_name || "unknown"})`);
}

(async () => {
  if (process.argv.includes("--discover-telegram")) {
    await discoverTelegramChatId();
    return;
  }

  const dryRun = process.argv.includes("--dry-run");
  const [niftyQ, vixQ, spQ, fxRate, ...swingQs] = await Promise.all([
    fetchYahooQuote("^NSEI"),
    fetchYahooQuote("^INDIAVIX"),
    fetchYahooQuote("^GSPC"),
    fetchUsdInr(),
    ...SWING_BASE.map((s) => fetchYahooQuote(s.sym)),
  ]);

  const nifty = niftyQ?.price ?? 25660.25;
  const vix = vixQ?.price ?? 14.16;
  const spPct = spQ?.pct1D ?? 0;
  const giftNifty = Math.round(nifty);
  const btst = computeBtst({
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

  const enrichedSwing = SWING_BASE.map((item, idx) => {
    const cmp = swingQs[idx]?.price ?? item.cmp;
    const upsidePct = +(((item.target - cmp) / cmp) * 100).toFixed(1);
    return { ...item, cmp, upsidePct };
  });

  const plainCards = enrichedSwing.map((s) => {
    const up = s.upsidePct >= 0 ? `+${s.upsidePct}%` : `${s.upsidePct}%`;
    return [
      `▸ ${s.ticker}  (${s.sector})`,
      `   CMP: ₹${s.cmp.toFixed(2)}   |   Upside: ${up}   |   R:R: ${s.rr}`,
      `   Buy: ${s.buyZone}   |   Tgt: ₹${s.target}   |   SL: ₹${s.stopLoss}`,
    ].join("\n");
  });

  const plainMessage = [
    `📊 NIFTY & SWING BRIEF — ${sessionLabel.toUpperCase()}`,
    `🕒 ${istNow} IST`,
    ``,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `🇮🇳 BTST CALL: ${btst.signal}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `Nifty 50 : ${nifty.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
    `India VIX: ${vix.toFixed(2)}   |   USD/INR: ₹${fxRate.toFixed(2)}`,
    `Score    : ${btst.score >= 0 ? "+" : ""}${btst.score} / 100   |   Ref: ${giftNifty.toLocaleString("en-IN")} (${btst.gap >= 0 ? "+" : ""}${btst.gap.toFixed(1)} pts)`,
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
  ].join("\n");

  const htmlCards = enrichedSwing.map((s) => {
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

  const csvContent = buildSwingCsv(enrichedSwing);
  const csvFilename = `swing-trade-sheet-${isoDate}.csv`;

  console.log("--- GENERATED DIGEST ---\n" + plainMessage + "\n------------------------");

  if (dryRun) {
    console.log("Dry run complete (no message sent). CSV bytes:", csvContent.length);
    return;
  }

  const res = await sendAlerts({ plainMessage, telegramHtml, csvContent, csvFilename });
  console.log("Sent successfully:", res);
})();
