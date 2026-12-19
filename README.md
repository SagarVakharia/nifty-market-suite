# Nifty & Portfolio Suite

Multi-route Indian equity portfolio tracker, global market cue predictor, GIFT Nifty & BTST command center, daily research screener, sector analytics dashboard, and automated 8:45 AM & 2:45 PM IST Telegram/WhatsApp BTST & swing digest built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, and **Chart.js**.

Built by **[Sagar Vakharia](https://www.linkedin.com/in/sagar-vakharia-869a4b16a/)** · [GitHub](https://github.com/SagarVakharia)

---

## UI Snapshots

### Portfolio Holdings (`/`)
![Portfolio Holdings Dashboard](docs/screenshots/portfolio.png)

### Global Markets, Prediction & USD/INR (`/global`)
![Global Markets & FX Dashboard](docs/screenshots/global.png)

### BTST & GIFT Nifty Command Center (`/btst`)
![BTST & GIFT Nifty Command Center](docs/screenshots/btst.png)

### Daily Stock Research & Position Sizer (`/research`)
![Daily Research Dashboard](docs/screenshots/research.png)

### Sector Mix Breakdown (`/sectors`)
![Sector Mix Breakdown](docs/screenshots/sectors.png)

---

## Tech Stack

- **Framework:** Next.js `15.5.31` (App Router + Route Handlers + Middleware)
- **UI & Styling:** React `19.0.1`, Tailwind CSS `3.4.17`, Framer Motion (3D tilt, spotlight & spring transitions), PostCSS `8.4.49`, Autoprefixer `10.4.20`
- **Charts:** Chart.js `4.4.7` & `react-chartjs-2` `5.3.0` (registered once in [`src/components/ChartRegistry.ts`](src/components/ChartRegistry.ts))
- **Language:** TypeScript `5.7.2`
- **Automation:** GitHub Actions scheduled cron ([`.github/workflows/daily-whatsapp.yml`](.github/workflows/daily-whatsapp.yml)) + Node.js script ([`scripts/send-daily-whatsapp.mjs`](scripts/send-daily-whatsapp.mjs))

---

## How the Application Works

The app renders 5 client-interactive pages inside a shared layout ([`src/app/layout.tsx`](src/app/layout.tsx)) with persistent navigation ([`src/components/Nav.tsx`](src/components/Nav.tsx)) and global footer ([`src/components/Footer.tsx`](src/components/Footer.tsx)). Each page initializes immediately with baseline snapshot data from [`src/lib/marketData.ts`](src/lib/marketData.ts) and hydrates live quotes asynchronously from Node.js API routes, auto-refreshing every 30–60 seconds (or on demand via **Refresh Now**).

### 1. Portfolio Holdings (`/`, [`src/app/page.tsx`](src/app/page.tsx))
- Fetches `GET /api/portfolio` (auto-refreshes every 60s; `?refresh=1` bypasses the 30s server cache).
- **Global Pulse & FX Strip:** Displays S&P 500, Nasdaq, Singapore STI, Germany DAX, live USD/INR spot rate, and Nifty 50 + India VIX with quick navigation to `/btst`.
- **What Moved Most:** Computes top 2 gainers and top 2 decliners across all 12 holdings (`HDFCBANK`, `BEL`, `HINDZINC`, `BHEL`, `SAIL`, `NMDC`, `ALLCARGO`, `IFCI`, `IRBINVIT`, `BAJAJHIND`, `IDEA`, `HFCL`) with a toggle between **1-Month** and **1-Day** returns.
- **Holdings Grid:** Filter by ticker/company/sector search, filter pills by sector, and sort by `1M %` (high/low), `1D %`, `Dividend Yield`, or `Ticker (A → Z)`. Each card renders a 1-month Chart.js area sparkline, P/E, dividend yield, 52-week range, and curated corporate headlines.

### 2. Global Markets & USD/INR (`/global`, [`src/app/global/page.tsx`](src/app/global/page.tsx))
- Fetches `GET /api/market/live` every 60 seconds.
- **Indian Market Prediction Model:** Calculates a directional Nifty 50 next-open estimate from live global cues (with interactive sliders for what-if testing):
  - `compositePct = (0.4 * us + 0.2 * de + 0.2 * sg - 0.2 * fx) * 0.7`
  - `us` = average 1D % move of S&P 500 and Nasdaq (40% weight)
  - `de` = Germany DAX 1D % (20% weight)
  - `sg` = Singapore STI 1D % (20% weight)
  - `fx` = USD/INR 1D % move (negative 20% weight; rupee weakening pressures FPI flows)
  - `score = clamp(round(compositePct * 100), -100, 100)`
- **Charts & Converter:** Renders 1-month line charts for S&P 500/Nasdaq, DAX, STI, and USD/INR plus a live USD-to-INR converter with 1-month range bounds.

### 3. BTST & GIFT Nifty Command Center (`/btst`, [`src/app/btst/page.tsx`](src/app/btst/page.tsx))
- Polls `GET /api/market/live` on a configurable timer (**15s**, **30s**, or **60s**) with **Pause / Resume** and **Sync to Live** controls.
- Sends live or user-overridden cues (`giftNifty`, `spPct`, `indiaVix`, `usdInr`, `baseNifty`) to `POST /api/predict/btst` (powered by `computeBtstCall` in [`src/lib/whatsappDigest.ts`](src/lib/whatsappDigest.ts)):
  - `gap = giftNifty - baseNifty` (defaults to `25699.3` if `baseNifty` is omitted)
  - `score = clamp(round(20 + clamp(gap / 6, -40, 40) + clamp(spPct * 12, -25, 25) - max(0, (indiaVix - 15) * 3) - clamp((usdInr - 92.5) * 10, -10, 10)), -100, 100)`
  - Signals: `>= 45` → `BTST LONG · CAUTIOUS BULLISH`, `>= 10` → `MILD LONG / SCALP ONLY`, `> -25` → `NO BTST · WAIT FOR OPEN`, else `BTST SHORT BIAS`.
- Computes Entry/Support (`baseNifty - 45` to `+ 15`), Target Zone (`baseNifty + 145` to `max(targetLow + 50, giftNifty + 120)`), Stop-Loss (`baseNifty - 110`), a visual gap meter, an on-demand **Send BTST Alert** button (`POST /api/alerts/send`), and the [`WhatsAppDigestCard`](src/components/WhatsAppDigestCard.tsx) for previewing/sending the full daily digest.

### 4. Daily Stock Research (`/research`, [`src/app/research/page.tsx`](src/app/research/page.tsx))
- Fetches `GET /api/market/live?scope=research` every 60 seconds to update live NSE CMP and recalculate upside percentage (`((target - cmp) / cmp) * 100`) for 6 **Long-Term Picks** (`VBL`, `ICICIAMC`, `BAJFINANCE`, `INDHOTEL`, `BAJAJ-AUTO`, `COALINDIA`) and 6 **Swing Trade Setups** (`TEXRAIL`, `GOKEX`, `DWARKESH`, `CHOICEIN`, `NMDC`, `BEL`).
- **Position Size Calculator:** Dynamically sizes recommended shares for every stock card from user-entered Capital (`₹`) and Risk/Trade (`%`):
  - `maxRisk = (capital * riskPct) / 100`
  - `riskPerShare = max(1, cmp - stopLoss)`
  - `shares = floor(maxRisk / riskPerShare)`
- Includes [`WhatsAppDigestCard`](src/components/WhatsAppDigestCard.tsx) to preview or dispatch the daily swing sheet over WhatsApp.

### 5. Sector Mix Breakdown (`/sectors`, [`src/app/sectors/page.tsx`](src/app/sectors/page.tsx))
- Fetches `GET /api/portfolio` every 60 seconds.
- Groups holdings by sector, renders a Chart.js **Doughnut** distribution chart, and builds a table with count, portfolio percentage, average 1M %, average 1D %, and ticker badges.

### 6. Automated 8:45 AM & 2:45 PM IST Telegram & WhatsApp Digest
- [`src/lib/whatsappDigest.ts`](src/lib/whatsappDigest.ts) (`buildDailyDigest`, `dispatchWhatsAppMessage`) combines live Nifty 50, India VIX, S&P 500, USD/INR, BTST call/levels, and all 6 Swing Setups into a formatted digest (automatically split into `<= 1400`-character chunks).
- Configured providers (`getConfiguredProviders` sends to all configured channels):
  1. **Telegram Bot API (Free, Instant, No Expiry)** (`TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`)
  2. **CallMeBot** (`CALLMEBOT_API_KEY` + `CALLMEBOT_PHONE`/`ALERT_TO_NUMBER`)
  3. **Meta WhatsApp Cloud API** (`META_WA_TOKEN` + `META_WA_PHONE_ID` + `META_WA_TO`/`ALERT_TO_NUMBER`)
  4. **Twilio** (`TWILIO_ACCOUNT_SID` + `TWILIO_AUTH_TOKEN` + `TWILIO_FROM` + `ALERT_TO_NUMBER`)
- **GitHub Actions Cron ([`.github/workflows/daily-whatsapp.yml`](.github/workflows/daily-whatsapp.yml)):** Runs automatically Monday–Friday at **8:45 AM IST** (`03:15 UTC`) and **2:45 PM IST** (`09:15 UTC`), plus manual `workflow_dispatch`, executing `node scripts/send-daily-whatsapp.mjs` to deliver the spacious HTML brief and a live `.csv` Swing Trade spreadsheet attachment.

---

## APIs Used & What Each One Does

### External Upstream APIs

| Provider | Endpoint | Used By | Purpose | Caching & Fallback |
| --- | --- | --- | --- | --- |
| **Yahoo Finance Chart API** | `https://query1.finance.yahoo.com/v8/finance/chart/{symbol}?range=1mo&interval=1d` | [`src/lib/liveMarket.ts`](src/lib/liveMarket.ts) (`fetchYahooChart`) & [`scripts/send-daily-whatsapp.mjs`](scripts/send-daily-whatsapp.mjs) | Fetches live quotes, previous closes, 1D/1M % changes, 52W low/high, and 1M daily closing price series for all 12 portfolio holdings (`*.NS` / `IRBINVIT.BO`), 12 research picks, `USDINR=X`, and 7 market indices (`^GSPC`, `^IXIC`, `^GDAXI`, `^STI`, `^NSEI`, `^BSESN`, `^INDIAVIX`). | In-memory 30s TTL cache (`quoteCache`); 8s `AbortSignal.timeout`; falls back to [`src/lib/marketData.ts`](src/lib/marketData.ts) snapshot if unreachable. |
| **Open ExchangeRate API** | `https://open.er-api.com/v6/latest/USD` (configurable via `FX_API_URL`) | [`src/app/api/fx/route.ts`](src/app/api/fx/route.ts), [`src/lib/liveMarket.ts`](src/lib/liveMarket.ts), & [`scripts/send-daily-whatsapp.mjs`](scripts/send-daily-whatsapp.mjs) | Fetches live `USD → INR` spot rate, validated within `50..150`. | 30s Next.js fetch revalidation (`no-store` when `?refresh=1`); 6s timeout; falls back to `92.9955` snapshot. |
| **Telegram Bot API** | `https://api.telegram.org/bot{TOKEN}/sendMessage` | [`src/lib/whatsappDigest.ts`](src/lib/whatsappDigest.ts) & [`scripts/send-daily-whatsapp.mjs`](scripts/send-daily-whatsapp.mjs) | 100% free, zero-expiry personal bot alerts (Option 1 when `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` are configured). | 12s timeout; chunked into `<= 3800`-char messages. |
| **CallMeBot WhatsApp API** | `https://api.callmebot.com/whatsapp.php` | [`src/lib/whatsappDigest.ts`](src/lib/whatsappDigest.ts) & [`scripts/send-daily-whatsapp.mjs`](scripts/send-daily-whatsapp.mjs) | Free personal WhatsApp message delivery (Option 2 when `CALLMEBOT_API_KEY` is configured). | 12s timeout; chunked into `<= 1400`-char messages. |
| **Meta WhatsApp Cloud API** | `https://graph.facebook.com/v21.0/{META_WA_PHONE_ID}/messages` | [`src/lib/whatsappDigest.ts`](src/lib/whatsappDigest.ts) & [`scripts/send-daily-whatsapp.mjs`](scripts/send-daily-whatsapp.mjs) | Official free-tier WhatsApp Business Cloud delivery (Option 2 when `META_WA_TOKEN` & `META_WA_PHONE_ID` are set). | 12s timeout; bearer auth. |
| **Twilio REST API** | `https://api.twilio.com/2010-04-01/Accounts/{SID}/Messages.json` | [`src/lib/whatsappDigest.ts`](src/lib/whatsappDigest.ts) & [`scripts/send-daily-whatsapp.mjs`](scripts/send-daily-whatsapp.mjs) | Option 3 fallback for WhatsApp/SMS alert dispatch via HTTP Basic Auth (`TWILIO_*` env vars). | 12s timeout; returns `503` if no provider is configured. |

### Internal Next.js Route Handlers (`src/app/api/**`)

| Method & Path | Handler File | Rate Limit (Default) | Query / Body & Behavior |
| --- | --- | --- | --- |
| `GET /api/portfolio` | [`src/app/api/portfolio/route.ts`](src/app/api/portfolio/route.ts) | `RATE_LIMIT_PUBLIC_RPM` (`30`/min per IP) | Accepts `?refresh=1`. Calls `getLivePortfolio()` to aggregate all 12 holdings, shared 1M dates, 6 global/Indian pulse metrics, and USD/INR. |
| `GET /api/market/live` | [`src/app/api/market/live/route.ts`](src/app/api/market/live/route.ts) | `RATE_LIMIT_PUBLIC_RPM` (`30`/min per IP) | Accepts `?refresh=1` and `?scope=research`. Returns `getLiveResearch()` (Long-Term + Swing CMP & upside) when `scope=research`, or `getLiveMarketOverview()` (indices + FX series) otherwise. |
| `GET /api/fx` | [`src/app/api/fx/route.ts`](src/app/api/fx/route.ts) | `RATE_LIMIT_PUBLIC_RPM` (`30`/min per IP) | Returns `{ usdInr, source, updatedAt }` from `FX_API_URL` with snapshot fallback. |
| `POST /api/predict/btst` | [`src/app/api/predict/btst/route.ts`](src/app/api/predict/btst/route.ts) | `RATE_LIMIT_COMPUTE_RPM` (`20`/min per IP) | Validates JSON body via `validateBtstInput` (`giftNifty`, `spPct`, `indiaVix`, `usdInr`, optional `baseNifty`) and returns `computeBtstCall()` (`score`, `gap`, `signal`, `entryLow`, `entryHigh`, `targetLow`, `targetHigh`, `stopLoss`). |
| `POST /api/alerts/send` | [`src/app/api/alerts/send/route.ts`](src/app/api/alerts/send/route.ts) | `RATE_LIMIT_ALERT_RPM` (`5`/min per IP) | Validates `message` (1–2500 characters) and dispatches via the configured WhatsApp provider (`callmebot`, `meta`, or `twilio`). |
| `GET /api/alerts/daily` | [`src/app/api/alerts/daily/route.ts`](src/app/api/alerts/daily/route.ts) | `RATE_LIMIT_ALERT_RPM` (`5`/min per IP) | `?preview=1` returns the formatted digest without sending; `?format=csv` downloads the live Swing Trade spreadsheet `.csv`. Without query params, checks optional `Authorization: Bearer ${CRON_SECRET}` and dispatches the daily digest + CSV. |
| `POST /api/alerts/daily` | [`src/app/api/alerts/daily/route.ts`](src/app/api/alerts/daily/route.ts) | `RATE_LIMIT_ALERT_RPM` (`5`/min per IP) | Accepts optional `{ giftNifty, dryRun }`. Builds the live digest and either returns a preview (`dryRun: true`) or sends it via WhatsApp. |
| `GET /api/health` | [`src/app/api/health/route.ts`](src/app/api/health/route.ts) | None | Returns `{ status: "ok", timestamp }` for uptime/health checks. |

---

## Security, Validation & Middleware

- **Security Headers ([`src/middleware.ts`](src/middleware.ts)):** Applies `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()` across responses; [`next.config.mjs`](next.config.mjs) sets `poweredByHeader: false`.
- **Rate Limiting ([`src/lib/rateLimit.ts`](src/lib/rateLimit.ts)):** In-memory sliding 60-second window per client IP (`x-forwarded-for`), returning HTTP `429` with `Retry-After` when exceeded.
- **Input Validation ([`src/lib/validation.ts`](src/lib/validation.ts)):** Enforces strict object allowlists, prototype-pollution key checks (`__proto__`, `constructor`, `prototype`), and finite numeric bounds for BTST scoring inputs.

---

## Run Locally

### Prerequisites
- **Node.js** (v18+ / v20+ recommended) and **npm**

### 1. Configure environment variables
Copy `.env.example` to `.env.local`:

```powershell
Copy-Item .env.example .env.local
```

```bash
cp .env.example .env.local
```

#### Environment Variables (`.env.local`)
- `FX_API_URL` — Upstream USD/INR endpoint (default: `https://open.er-api.com/v6/latest/USD`)
- `RATE_LIMIT_PUBLIC_RPM` — Requests/min limit for `/api/portfolio`, `/api/market/live`, `/api/fx` (default: `30`)
- `RATE_LIMIT_COMPUTE_RPM` — Requests/min limit for `/api/predict/btst` (default: `20`)
- `RATE_LIMIT_ALERT_RPM` — Requests/min limit for `/api/alerts/send` and `/api/alerts/daily` (default: `5`)
- **Option 1 — Telegram Bot (100% Free, Recommended):** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`
  1. Message `@BotFather` in Telegram → `/newbot` → copy your Bot Token.
  2. Open your new bot chat and tap **Start** (or send `hi`).
  3. Run `node scripts/send-daily-whatsapp.mjs --discover-telegram` (with `TELEGRAM_BOT_TOKEN` set) or visit `https://api.telegram.org/bot<TOKEN>/getUpdates` to copy your `chat.id`.
- **Option 2 — CallMeBot (Free WhatsApp):** `CALLMEBOT_PHONE`, `CALLMEBOT_API_KEY`
- **Option 3 — Meta WhatsApp Cloud API:** `META_WA_TOKEN`, `META_WA_PHONE_ID`, `META_WA_TO`
- **Option 4 — Twilio WhatsApp / SMS:** `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`, `ALERT_TO_NUMBER`
- **Optional Cron Auth:** `CRON_SECRET` for securing automated `GET /api/alerts/daily` calls

*(Keep all credentials server-side only; never prefix secrets with `NEXT_PUBLIC_`.)*

### 2. Install dependencies & run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. *(Avoid running two `next dev` instances simultaneously in the same folder, as they share `.next`.)*

### 3. Test daily digest script (dry run)

```bash
node scripts/send-daily-whatsapp.mjs --dry-run
```

### 4. Production build

```bash
npm run build
npm run start
```

---

## Project Structure

```text
nifty-market-suite/
├── .env.example
├── .env.local                      # Local environment config (gitignored)
├── .github/
│   └── workflows/
│       └── daily-whatsapp.yml      # Mon–Fri 8:45 AM & 2:45 PM IST cron job
├── docs/
│   └── screenshots/                # UI snapshots embedded in README
│       ├── portfolio.png
│       ├── global.png
│       ├── btst.png
│       ├── research.png
│       └── sectors.png
├── scripts/
│   └── send-daily-whatsapp.mjs     # Standalone daily digest script (--dry-run)
├── next.config.mjs
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
├── tsconfig.json
└── src/
    ├── middleware.ts               # Security headers
    ├── app/
    │   ├── globals.css
    │   ├── layout.tsx              # Root layout, metadata & Footer
    │   ├── page.tsx                # / (Portfolio Holdings)
    │   ├── btst/page.tsx           # /btst (BTST & GIFT Nifty)
    │   ├── global/page.tsx         # /global (Global Cues & USD/INR)
    │   ├── research/page.tsx       # /research (Daily Research & Position Sizer)
    │   ├── sectors/page.tsx        # /sectors (Sector Mix Breakdown)
    │   └── api/
    │       ├── alerts/daily/route.ts
    │       ├── alerts/send/route.ts
    │       ├── fx/route.ts
    │       ├── health/route.ts
    │       ├── market/live/route.ts
    │       ├── portfolio/route.ts
    │       └── predict/btst/route.ts
    ├── components/
    │   ├── ChartRegistry.ts        # Chart.js component registration
    │   ├── Footer.tsx              # Copyright, LinkedIn, GitHub & disclaimers
    │   ├── Nav.tsx                 # Top header, IST clock & route tabs
    │   └── WhatsAppDigestCard.tsx  # Daily WhatsApp preview & send card
    └── lib/
        ├── liveMarket.ts           # Yahoo Finance & FX fetchers + 30s cache
        ├── marketData.ts           # Baseline snapshot data & research picks
        ├── rateLimit.ts            # Per-IP sliding-window rate limiter
        ├── validation.ts           # BTST input schema validation
        └── whatsappDigest.ts       # Digest builder & multi-provider sender
```

---

## Author & Links

- **Author:** Sagar Vakharia
- **LinkedIn:** [Sagar Vakharia](https://www.linkedin.com/in/sagar-vakharia-869a4b16a/)
- **GitHub:** [github.com/SagarVakharia](https://github.com/SagarVakharia)

## Disclaimer & Copyright

&copy; 2026 Sagar Vakharia. All rights reserved.

Market quotes, BTST signals, and research ideas are provided strictly for informational and educational purposes only and do not constitute SEBI-registered financial, investment, or trading advice.
