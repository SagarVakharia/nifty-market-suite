# Nifty & Portfolio Suite

Multi-route Indian market dashboard with a sample watchlist, global market cue predictor, GIFT Nifty & BTST command center, daily research screener, sector analytics dashboard, optional per-user read-only portfolios from Upstox, Zerodha Kite, and Dhan, and automated 8:45 AM & 2:45 PM IST Telegram/WhatsApp BTST & swing digest built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, and **Chart.js**.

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
- Displays the bundled sample watchlist and fetches `GET /api/portfolio` (auto-refreshes every 60s; `?refresh=1` bypasses the 30s server cache). It is not automatically associated with a visitor's brokerage account.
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

### 7. Customer sign-in and trading accounts (`/login`, `/signup`, `/account`)
- Users register at `/signup` and sign in at `/login`. Middleware requires authentication for application pages; the main dashboard also requires at least one broker connection.
- Signed-in users manage connections in the top **My Account** tab. They can connect **Upstox, Zerodha Kite, and Dhan** independently. Each broker has its own official login/consent flow and API contract; there is no universal brokerage API.
- After broker authorization, the root dashboard displays that user's holdings alongside the market overview/watchlist. The dedicated demo login uses fictional sample holdings and cannot connect a real broker.
- Broker tokens are encrypted server-side with AES-256-GCM before being stored in Supabase. The client never receives broker access tokens. The integrations are read-only and do not place or manage orders.
- Broker application keys/secrets are configured by the site operator in server environment settings. Customers authenticate on the broker's own website; the app never asks for their broker password or trading PIN.
- New brokers require their own approved API app and adapter implementation. Before selling or publicly operating these connections, confirm each broker's developer terms, app approval, and commercial distribution requirements.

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
| `POST /api/auth/login` | [`src/app/api/auth/login/route.ts`](src/app/api/auth/login/route.ts) | `RATE_LIMIT_AUTH_IP_RPM` (`10`/min per IP) + per-account exponential backoff (2–30 seconds) | Validates an email/password payload and proxies sign-in through Supabase Auth. Backoff resets on successful sign-in; there is no permanent account lockout. |
| `POST /api/auth/signup` | [`src/app/api/auth/signup/route.ts`](src/app/api/auth/signup/route.ts) | `RATE_LIMIT_AUTH_IP_RPM` (`10`/min per IP) + 3/day per email | Validates a strict email/password payload and proxies account creation through Supabase Auth. |
| `GET /api/portfolio` | [`src/app/api/portfolio/route.ts`](src/app/api/portfolio/route.ts) | `RATE_LIMIT_PUBLIC_RPM` (`30`/min per IP) | Accepts `?refresh=1`. Calls `getLivePortfolio()` to aggregate the sample watchlist, shared 1M dates, 6 global/Indian pulse metrics, and USD/INR. |
| `GET/PUT /api/watchlist` | [`src/app/api/watchlist/route.ts`](src/app/api/watchlist/route.ts) | 60/min per signed-in user | Supporting API for per-user stock selections; the dashboard watchlist UI is temporarily disabled. |
| `GET /api/market/live` | [`src/app/api/market/live/route.ts`](src/app/api/market/live/route.ts) | `RATE_LIMIT_PUBLIC_RPM` (`30`/min per IP) | Accepts `?refresh=1` and `?scope=research`. Returns `getLiveResearch()` (Long-Term + Swing CMP & upside) when `scope=research`, or `getLiveMarketOverview()` (indices + FX series) otherwise. |
| `GET /api/fx` | [`src/app/api/fx/route.ts`](src/app/api/fx/route.ts) | `RATE_LIMIT_PUBLIC_RPM` (`30`/min per IP) | Returns `{ usdInr, source, updatedAt }` from `FX_API_URL` with snapshot fallback. |
| `POST /api/predict/btst` | [`src/app/api/predict/btst/route.ts`](src/app/api/predict/btst/route.ts) | `RATE_LIMIT_COMPUTE_RPM` (`20`/min per IP) | Validates JSON body via `validateBtstInput` (`giftNifty`, `spPct`, `indiaVix`, `usdInr`, optional `baseNifty`) and returns `computeBtstCall()` (`score`, `gap`, `signal`, `entryLow`, `entryHigh`, `targetLow`, `targetHigh`, `stopLoss`). |
| `POST /api/alerts/send` | [`src/app/api/alerts/send/route.ts`](src/app/api/alerts/send/route.ts) | `RATE_LIMIT_ALERT_RPM` (`5`/min per IP) | Validates `message` (1–2500 characters) and dispatches via the configured WhatsApp provider (`callmebot`, `meta`, or `twilio`). |
| `GET /api/alerts/daily` | [`src/app/api/alerts/daily/route.ts`](src/app/api/alerts/daily/route.ts) | `RATE_LIMIT_ALERT_RPM` (`5`/min per IP) | `?preview=1` returns the formatted digest without sending; `?format=csv` downloads the live Swing Trade spreadsheet `.csv`. Without query params, checks optional `Authorization: Bearer ${CRON_SECRET}` and dispatches the daily digest + CSV. |
| `POST /api/alerts/daily` | [`src/app/api/alerts/daily/route.ts`](src/app/api/alerts/daily/route.ts) | `RATE_LIMIT_ALERT_RPM` (`5`/min per IP) | Accepts optional `{ giftNifty, dryRun }`. Builds the live digest and either returns a preview (`dryRun: true`) or sends it via WhatsApp. |
| `GET /api/health` | [`src/app/api/health/route.ts`](src/app/api/health/route.ts) | None | Returns `{ status: "ok", timestamp }` for uptime/health checks. |
| `POST /api/brokers/{broker}/connect` | `src/app/api/brokers/[broker]/connect/route.ts` | 30/min per IP + 10/min per user | Starts the broker-specific OAuth/consent flow for `upstox`, `zerodha`, or `dhan`. |
| `GET /api/brokers/{broker}/callback` | `src/app/api/brokers/[broker]/callback/route.ts` | 30/min per IP + signed-in user + validated state | Exchanges the broker callback for a token and stores it encrypted for that user. |
| `GET /api/brokers/{broker}/holdings` | `src/app/api/brokers/[broker]/holdings/route.ts` | Signed-in user; 30/min per user | Retrieves read-only holdings from that user's connected broker. |
| `GET /api/brokers/connections` | `src/app/api/brokers/connections/route.ts` | 60/min per user | Returns only that user's connection status and token-expiry metadata. |
| `DELETE /api/brokers/{broker}/connection` | `src/app/api/brokers/[broker]/connection/route.ts` | 30/min per IP + 20/min per user | Deletes the user's stored broker token. |

---

## Security, Validation & Middleware

- **Security Headers ([`src/middleware.ts`](src/middleware.ts)):** Applies `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()` across responses; [`next.config.mjs`](next.config.mjs) sets `poweredByHeader: false`.
- **Rate Limiting ([`src/lib/rateLimit.ts`](src/lib/rateLimit.ts)):** Atomic, shared Supabase Postgres rate-limit buckets (HMAC-hashed identifiers), returning HTTP `429` with `Retry-After`. Login uses per-IP limits and capped per-account exponential backoff; signup is limited per IP and email. Broker actions also have per-user limits. The in-memory fallback is development-only; production fails closed if persistent rate-limit storage is unavailable.
- **Trusted proxy IPs ([`src/lib/security.ts`](src/lib/security.ts)):** Production trusts forwarding headers only when Vercel is detected or `RATE_LIMIT_TRUSTED_PROXY_HEADERS=true` is explicitly set. On other hosting providers, enable this only if the proxy overwrites the forwarded IP headers, and set `RATE_LIMIT_TRUSTED_PROXY_HOPS` to the number of trusted proxies. Without a trusted proxy, production puts traffic in a shared fallback bucket rather than trusting caller-supplied IPs.
- **Input Validation ([`src/lib/validation.ts`](src/lib/validation.ts), [`src/lib/requestBody.ts`](src/lib/requestBody.ts)):** Enforces strict object allowlists and numeric bounds, rejects malformed fields, and caps JSON request bodies before parsing.
- **Supabase Auth provider limits:** The app adds rate limits to its sign-in/sign-up routes, but Supabase's public Auth API can also be called directly with the public anon key. Keep Supabase's project-level Auth rate limits enabled/configured in **Authentication → Rate Limits**; the application-level limits are an additional layer, not a replacement.
- **Error responses:** API responses avoid returning stack traces, filesystem paths, raw SQL/provider bodies, or secret values. Detailed failures are logged server-side.

---

## Run Locally

### Prerequisites
- **Node.js** (v18+ / v20+ recommended) and **npm**

### Connect trading accounts and configure sign-in

This is a hosted, multi-user feature. Configure each broker app once as the site operator. Users first sign in at `/login` or create an account at `/signup`; signed-in users manage broker connections from the **My Account** tab at `/account`.

Start by copying the environment template:

```powershell
Copy-Item .env.example .env.local
```

```bash
cp .env.example .env.local
```

1. **Create a Supabase project.** In Supabase, enable the Email provider under **Authentication → Providers**. Set the project Site URL to your app origin (`http://localhost:3000` for development or `https://YOUR_DOMAIN` for production). Add these exact redirect URLs under **Authentication → URL Configuration**: `http://localhost:3000/login`, `http://localhost:3000/reset-password`, `https://YOUR_DOMAIN/login`, and `https://YOUR_DOMAIN/reset-password` (include `confirmed=1` on the login URL if your allow-list requires exact URLs). Keep the reset-password email template using Supabase's confirmation URL (`{{ .ConfirmationURL }}`) so the recovery link is verified before it returns to the app. Configure custom SMTP under **Project Settings → Authentication → SMTP Settings** for reliable production delivery; the built-in email service has restrictive limits.
2. **Create the Supabase tables and RPCs.** Apply these migrations in order using the Supabase SQL Editor or Supabase CLI: [`20261220000000_upstox_connections.sql`](supabase/migrations/20261220000000_upstox_connections.sql), [`20261220005000_multi_broker_connections.sql`](supabase/migrations/20261220005000_multi_broker_connections.sql), and [`20261220010000_security_rate_limits.sql`](supabase/migrations/20261220010000_security_rate_limits.sql). The security migration adds private, service-role-only rate-limit storage and bounded account backoff. The dashboard watchlist is temporarily disabled; apply [`20261220015000_user_market_watchlists.sql`](supabase/migrations/20261220015000_user_market_watchlists.sql) when re-enabling its UI.
3. **Register broker applications** in each official developer portal. Set each callback URL exactly as configured below, using your real production domain:
   - Upstox: [Upstox Developer Apps](https://account.upstox.com/developer/apps), callback `/api/brokers/upstox/callback`.
   - Zerodha: [Kite Connect](https://developers.kite.trade/), callback `/api/brokers/zerodha/callback`.
   - Dhan: [DhanHQ Developer](https://dhanhq.co/), callback `/api/brokers/dhan/callback`.
   Register `http://localhost:3000` callback URLs for local development if the broker permits them. If a broker only permits one redirect URI, use separate app registrations for local and production. The Dhan flow asks each customer for their Dhan client ID, then sends them to Dhan for consent.
4. **Configure server environment variables** in `.env.local` for development and in your hosting provider's secret environment settings for production:
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase project URL and public anon/publishable key.
   - `SUPABASE_SERVICE_ROLE_KEY` — Supabase server-only service role key. Never expose it with a `NEXT_PUBLIC_` prefix.
   - `RATE_LIMIT_TRUSTED_PROXY_HEADERS` and `RATE_LIMIT_TRUSTED_PROXY_HOPS` — configure only for hosting behind a proxy that overwrites these headers. Vercel is recognized automatically.
   - `RATE_LIMIT_AUTH_IP_RPM` — app-level sign-in/sign-up request limit per trusted IP (default `10`/minute).
   - `DEMO_ACCOUNT_EMAIL` — optional email address for a dedicated Supabase demo user. That account sees clearly labelled fictional Upstox-style sample holdings and cannot connect or disconnect brokers.
   - `UPSTOX_API_KEY`, `UPSTOX_API_SECRET`, `UPSTOX_REDIRECT_URI` — operator's Upstox app credentials and callback URL.
   - `ZERODHA_API_KEY`, `ZERODHA_API_SECRET`, `ZERODHA_REDIRECT_URI` — operator's Kite Connect app credentials and callback URL.
   - `DHAN_APP_ID`, `DHAN_APP_SECRET`, `DHAN_REDIRECT_URI` — operator's Dhan app credentials and callback URL.
   - `TOKEN_ENCRYPTION_KEY` — a private, random 32-byte key encoded as Base64. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Use a separate value per environment and keep a protected backup; changing it makes existing stored tokens unreadable.
5. **Optional client demo account.** Set `DEMO_ACCOUNT_EMAIL` to a dedicated email in the server environment and restart/redeploy. In Supabase **Authentication → Users**, create a user for that exact email, confirm it, and set a unique password. The demo user signs in at `/login` just like every other user—there is no public demo bypass or automatic login. After sign-in, they see clearly labelled fictional sample holdings on the main dashboard. Demo users cannot connect real brokers. Share the demo login privately, use no real portfolio or broker credentials, and rotate its password periodically.
6. **Customer registration and password recovery.** New users visit `/signup`, enter their email and a password of at least eight characters, and select **Create account**. If email confirmation is enabled, they follow the link in the confirmation email, which returns them to `/login`; they then sign in. Existing users visit `/login` and sign in with their app email/password. If they forget their password, they select **Forgot password?**, request a reset email, and follow its link to `/reset-password` to set a new password. Keep Supabase Auth's email provider and rate limits enabled. All application pages require a valid sign-in.
7. **Connect a broker.** After sign-in, select the **My Account** tab. If no broker is connected, choose **Connect** for a configured broker. Dhan also asks for the customer's Dhan Client ID. The customer is redirected to the broker's own site to authenticate and approve access; the app never asks for broker passwords or trading PINs. The broker redirects back to the app, which stores that customer's encrypted token against their Supabase user and opens the personalized `/` dashboard. The dashboard shows their broker holdings below the market overview. The market watchlist UI is temporarily disabled. The demo user sees sample holdings in the same dashboard.
8. To remove an authorization, select **Disconnect** in **My Account** (this removes the saved token from this app; customers may also revoke the app in their broker account settings). If a broker token expires, select **Reconnect**. Use **Sign out** in the top header to leave the application. Do not paste API secrets or access tokens into browser storage, chat, or source code.

The application currently fetches long-term equity holdings only. It does not import trading positions or mutual funds, and does not execute orders. Each additional broker requires a dedicated adapter; arbitrary providers cannot be connected by changing credentials alone.

### 1. Configure environment variables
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

Keep all secrets server-side. The Supabase URL and anon/publishable key are designed to be public; the service role key, broker API secrets, alert-provider credentials, and token encryption key must never be exposed with `NEXT_PUBLIC_`.

### 2. Install dependencies & run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Development uses a separate `.next-dev` output directory, so a production build does not overwrite assets used by the running dev server. Avoid starting multiple dev servers on the same port.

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
├── supabase/
│   └── migrations/
│       ├── 20261220000000_upstox_connections.sql
│       ├── 20261220005000_multi_broker_connections.sql
│       ├── 20261220010000_security_rate_limits.sql
│       └── 20261220015000_user_market_watchlists.sql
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
    │   ├── login/page.tsx          # /login (Sign in)
    │   ├── signup/page.tsx         # /signup (Create account)
    │   ├── account/page.tsx        # /account (Broker connections)
    │   ├── btst/page.tsx           # /btst (BTST & GIFT Nifty)
    │   ├── global/page.tsx         # /global (Global Cues & USD/INR)
    │   ├── research/page.tsx       # /research (Daily Research & Position Sizer)
    │   ├── sectors/page.tsx        # /sectors (Sector Mix Breakdown)
    │   └── api/
    │       ├── alerts/daily/route.ts
    │       ├── alerts/send/route.ts
    │       ├── auth/                  # Rate-limited sign-in and sign-up proxies
    │       ├── fx/route.ts
    │       ├── health/route.ts
    │       ├── market/live/route.ts
    │       ├── portfolio/route.ts
    │       ├── brokers/             # Provider-specific OAuth, status and holdings APIs
    │       └── predict/btst/route.ts
    ├── components/
    │   ├── ChartRegistry.ts        # Chart.js component registration
    │   ├── Footer.tsx              # Copyright, LinkedIn, GitHub & disclaimers
    │   ├── Nav.tsx                 # Top header, IST clock & route tabs
    │   └── WhatsAppDigestCard.tsx  # Daily WhatsApp preview & send card
    └── lib/
        ├── liveMarket.ts           # Yahoo Finance & FX fetchers + 30s cache
        ├── marketData.ts           # Baseline snapshot data & research picks
        ├── brokerTypes.ts          # Shared supported broker and holding types
        ├── brokers.ts              # Upstox, Zerodha Kite and Dhan adapters
        ├── upstox.ts               # Upstox OAuth, token encryption & holdings client
        ├── rateLimit.ts            # Persistent Supabase rate limits and auth backoff
        ├── requestBody.ts          # Bounded JSON request parsing
        ├── authProxy.ts            # Authentication payload validation and Supabase client
        ├── security.ts             # Trusted proxy IP extraction
        ├── validation.ts           # Request input validation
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
