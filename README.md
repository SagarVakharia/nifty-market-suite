# Nifty & Portfolio Suite (Next.js App Router + Node.js)

Multi-route stock portfolio, global markets, GIFT Nifty, BTST signal engine, daily research, and sector breakdown dashboard built with Next.js 15, React 19, TypeScript, and Tailwind CSS.

## Prerequisites

- **Node.js** (v18+ or v20+ recommended) and **npm**

## Run Locally (Step-by-Step)

### 1. Navigate to the project folder

```powershell
cd C:\Users\sagar\coding\nifty-market-suite
```

### 2. Create your local environment file

**PowerShell:**
```powershell
Copy-Item .env.example .env.local
```

**Git Bash / macOS / Linux:**
```bash
cp .env.example .env.local
```

#### Environment Variables (`.env.local`)
- `FX_API_URL` — Upstream USD/INR endpoint (defaults to `https://open.er-api.com/v6/latest/USD`)
- `RATE_LIMIT_PUBLIC_RPM` — Requests/min limit for `/api/fx` (default `30`)
- `RATE_LIMIT_COMPUTE_RPM` — Requests/min limit for `/api/predict/btst` (default `20`)
- `RATE_LIMIT_ALERT_RPM` — Requests/min limit for `/api/alerts/send` (default `5`)
- **Optional Twilio SMS/WhatsApp Alerts** (keep server-side only; never prefix with `NEXT_PUBLIC_`):
  - `TWILIO_ACCOUNT_SID`
  - `TWILIO_AUTH_TOKEN`
  - `TWILIO_FROM`
  - `ALERT_TO_NUMBER`

### 3. Install dependencies

```powershell
npm install
```

> **Windows PowerShell note:** If PowerShell blocks `npm` with `npm.ps1 cannot be loaded because running scripts is disabled on this system`, either:
> - Run `npm.cmd` instead (`npm.cmd install`, `npm.cmd run dev`), **or**
> - Switch the terminal profile to Command Prompt (`cmd`), **or**
> - Enable local scripts for your Windows user once:
>   ```powershell
>   Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
>   ```

### 4. Start the development server

```powershell
npm run dev
```

Once Next.js prints `Ready`, open [http://localhost:3000](http://localhost:3000) in your browser.

Press `Ctrl + C` in the terminal to stop the server.

### 5. Production build (optional)

```powershell
npm run build
npm run start
```

## App Routes

- `/` — Portfolio Holdings Dashboard (12 stocks from `src/lib/marketData.ts`)
- `/global` — Global Markets (S&P 500, Germany DAX, Singapore STI) & USD/INR
- `/btst` — Nifty 50 BTST Position Engine & GIFT Nifty view
- `/research` — Daily Stock Research (Long-Term Picks & Swing Trade Setups)
- `/sectors` — Portfolio Sector Mix Breakdown

## Node.js API Endpoints

- `GET /api/portfolio` — Live NSE/BSE quotes & 1M daily series for all 12 holdings + global pulse (30s cache, `?refresh=1` to force)
- `GET /api/market/live` — Live S&P 500, Nasdaq, DAX, STI, Nifty 50, Sensex, India VIX, and USD/INR (`?scope=research` for live Research CMP)
- `GET /api/fx` — Live USD/INR feed with rate limiting & snapshot fallback
- `POST /api/predict/btst` — Schema-validated BTST score & signal calculator (`giftNifty`, `spPct`, `indiaVix`, `usdInr`, optional `baseNifty`)
- `POST /api/alerts/send` — WhatsApp/SMS alert sender (auto-detects CallMeBot, Meta Cloud API, or Twilio)
- `GET|POST /api/alerts/daily` — Generates live BTST + Swing Trade WhatsApp digest (`?preview=1` or `{ dryRun: true }` to preview without sending)
- `GET /api/health` — Server health check

## Daily WhatsApp Alerts (Free Setup for `+91 8329532226`)

Automated weekday delivery at **3:00 PM IST** is configured in [`.github/workflows/daily-whatsapp.yml`](.github/workflows/daily-whatsapp.yml) using [`scripts/send-daily-whatsapp.mjs`](scripts/send-daily-whatsapp.mjs).

### Recommended Free Option: CallMeBot (no credit card, no 72-hour expiry)
1. Save **+34 644 26 33 77** (check [callmebot.com](https://www.callmebot.com/) if the active bot number rotates) in WhatsApp and send: `I allow callmebot to send me messages`
2. Copy the `apikey` it replies with.
3. Add `CALLMEBOT_API_KEY=<your-key>` to `.env.local` (for local **Send to WhatsApp Now** buttons on `/btst` and `/research`), and add `CALLMEBOT_PHONE=918329532226` + `CALLMEBOT_API_KEY=<your-key>` in GitHub **Settings → Secrets and variables → Actions** for automatic Mon–Fri 3:00 PM IST delivery.

## Live Market Data & Baseline

Portfolio holdings, global indices, Nifty 50, India VIX, and research CMP automatically fetch live updates from Yahoo Finance (`v8/finance/chart`) and `open.er-api.com`, auto-refreshing every 30–60s with a manual **Refresh Now** button. Fallback snapshot values live in [`src/lib/marketData.ts`](src/lib/marketData.ts).

## Project Structure

```text
nifty-market-suite/
├── .env.example
├── .env.local              # Created locally (not committed)
├── next.config.mjs
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
├── tsconfig.json
└── src/
    ├── middleware.ts
    ├── app/
    │   ├── globals.css
    │   ├── layout.tsx
    │   ├── page.tsx        # /
    │   ├── btst/page.tsx   # /btst
    │   ├── global/page.tsx # /global
    │   ├── research/page.tsx # /research
    │   ├── sectors/page.tsx  # /sectors
    │   └── api/
    │       ├── alerts/send/route.ts
    │       ├── fx/route.ts
    │       ├── health/route.ts
    │       └── predict/btst/route.ts
    ├── components/
    │   ├── ChartRegistry.ts
    │   ├── Footer.tsx
    │   └── Nav.tsx
    └── lib/
        ├── liveMarket.ts
        ├── marketData.ts
        ├── rateLimit.ts
        └── validation.ts
```

## Author & Links

- **Author:** Sagar Vakharia
- **LinkedIn:** [Sagar Vakharia](https://www.linkedin.com/in/sagar-vakharia-869a4b16a/)
- **GitHub:** [github.com/SagarVakharia](https://github.com/SagarVakharia)

## Disclaimer & Copyright

&copy; 2026 Sagar Vakharia. All rights reserved.

Market data, BTST signals, and research ideas are provided strictly for informational and educational purposes only and do not constitute financial or investment advice.
