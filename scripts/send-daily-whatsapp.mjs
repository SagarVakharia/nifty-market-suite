const SWING_BASE = [
  { ticker: "TEXRAIL", sym: "TEXRAIL.NS", cmp: 124.85, buyZone: "₹122–125", target: 138, stopLoss: 118 },
  { ticker: "GOKEX", sym: "GOKEX.NS", cmp: 793.65, buyZone: "₹780–798", target: 865, stopLoss: 752 },
  { ticker: "DWARKESH", sym: "DWARKESH.NS", cmp: 49.42, buyZone: "₹48.20–49.60", target: 54.5, stopLoss: 46.8 },
  { ticker: "CHOICEIN", sym: "CHOICEIN.NS", cmp: 770.45, buyZone: "₹758–774", target: 830, stopLoss: 735 },
  { ticker: "NMDC", sym: "NMDC.NS", cmp: 67.96, buyZone: "₹66–67.50", target: 74, stopLoss: 64.5 },
  { ticker: "BEL", sym: "BEL.NS", cmp: 411.45, buyZone: "₹405–412", target: 438, stopLoss: 396 },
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
    targetHigh: Math.round(baseNifty + 215),
    stopLoss: Math.round(baseNifty - 110),
  };
}

function splitChunks(text, maxLen = 1400) {
  if (text.length <= maxLen) return [text];
  const lines = text.split("\n");
  const chunks = [];
  let cur = "";
  for (const l of lines) {
    const nxt = cur ? `${cur}\n${l}` : l;
    if (nxt.length > maxLen && cur) {
      chunks.push(cur);
      cur = l;
    } else {
      cur = nxt;
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

async function sendWhatsApp(message) {
  const chunks = splitChunks(message, 1400);

  if (process.env.CALLMEBOT_API_KEY) {
    const phone = (process.env.CALLMEBOT_PHONE || "918329532226").replace(/[^\d]/g, "");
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
    return { provider: "callmebot", chunks: chunks.length };
  }

  if (process.env.META_WA_TOKEN && process.env.META_WA_PHONE_ID) {
    const to = (process.env.META_WA_TO || "918329532226").replace(/[^\d]/g, "");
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
    return { provider: "meta", chunks: chunks.length };
  }

  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM &&
    process.env.ALERT_TO_NUMBER
  ) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    for (const chunk of chunks) {
      const form = new URLSearchParams({
        From: process.env.TWILIO_FROM,
        To: process.env.ALERT_TO_NUMBER,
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
    return { provider: "twilio", chunks: chunks.length };
  }

  throw new Error("No WhatsApp credentials found (CALLMEBOT_API_KEY, META_WA_TOKEN, or TWILIO_*).");
}

(async () => {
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
  const btst = computeBtst({
    giftNifty: Math.round(nifty),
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

  const swingLines = SWING_BASE.map((item, idx) => {
    const cmp = swingQs[idx]?.price ?? item.cmp;
    const up = (((item.target - cmp) / cmp) * 100).toFixed(1);
    return `• *${item.ticker}* ₹${cmp.toFixed(2)} | Buy ${item.buyZone} | Tgt ₹${item.target} (${Number(up) >= 0 ? "+" : ""}${up}%) | SL ₹${item.stopLoss}`;
  });

  const message = [
    `📊 *Nifty & Swing Daily Brief* (${istNow} IST)`,
    ``,
    `🇮🇳 *BTST CALL: ${btst.signal}*`,
    `• Nifty Spot: ${nifty.toLocaleString("en-IN", { minimumFractionDigits: 2 })} | VIX: ${vix.toFixed(2)} | USD/INR: ₹${fxRate.toFixed(2)}`,
    `• Score: ${btst.score >= 0 ? "+" : ""}${btst.score}/100 | Entry: ${btst.entryLow}–${btst.entryHigh} | Tgt: ${btst.targetLow}–${btst.targetHigh} | SL: ${btst.stopLoss}`,
    ``,
    `⚡ *SWING TRADE SHEET (2–10D)*`,
    ...swingLines,
    ``,
    `_Educational market tracker · Nifty & Portfolio Suite_`,
  ].join("\n");

  console.log("--- GENERATED DIGEST ---\n" + message + "\n------------------------");

  if (dryRun) {
    console.log("Dry run complete (no message sent).");
    return;
  }

  const res = await sendWhatsApp(message);
  console.log("Sent successfully:", res);
})();
