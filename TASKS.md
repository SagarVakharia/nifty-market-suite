# Project Task Manager — Nifty & Portfolio Suite

> **Owner:** Sagar Vakharia · [LinkedIn](https://www.linkedin.com/in/sagar-vakharia-869a4b16a/) · [GitHub](https://github.com/SagarVakharia/nifty-market-suite)  
> **Last Updated:** 2026-12-29

---

## 1. Current Status Summary

| Area | Status | Notes |
| --- | --- | --- |
| **Next.js Build & TypeScript** | ✅ Passing | `npx tsc --noEmit` & `npm run build` (`24/24` routes, Next.js `15.5.31`) |
| **ESLint** | ✅ Clean | `npm run lint` reports zero warnings or errors |
| **Automated Security Tests** | ✅ 9/9 Passing | `npm test` (`tests/security.test.ts` via Node test runner) |
| **Dependency Audit** | ✅ 0 Vulnerabilities | `npm audit` reported `0 vulnerabilities` |
| **Live Production Runtime** | ✅ Verified | `next start` routes, redirects, auth guards, `/api/health`, CORS/CSRF |
| **Daily Automation Script** | ✅ Syntax Valid | `scripts/send-daily-whatsapp.mjs` (`8:45 AM` & `2:45 PM IST` Mon–Fri) |

---

## 2. Completed Tasks

### UI, Theme & Motion
- [x] Frosted Aqua-Cyan glassmorphism shell with floating sidebar (`SidebarNav`), top quick-search & theme bar (`TopGlassBar`), and dark abyssal glass toggle (`ThemeProvider`).
- [x] Framer Motion 3D tilt cards, spotlight hover effects, route bloom transitions (`PageTransition`), animated count-up metrics (`AnimatedNumber`), and segmented pill tracks (`MotionPrimitives`).
- [x] Responsive mobile symmetrical navigation tabs and overflow-safe layout (`AppFrame`, `Nav`).
- [x] Multi-route dashboards:
  - [x] `/` — Portfolio overview, global pulse strip, top movers, earnings/events, filterable/sortable stock cards with 1M Chart.js sparklines.
  - [x] `/global` — Nifty Open Prediction Model with interactive US/EU/SG/FX cue sliders & live USD/INR converter.
  - [x] `/btst` — BTST & GIFT Nifty Command Center with live polling timer, score engine, gap meter, and alert dispatch.
  - [x] `/research` — Daily Stock Research (`Long-Term Picks`, `Swing Trade Setups`, `Daily Research Brief`), Target Upside bar chart, and Position Size Calculator.
  - [x] `/sectors` — Sector Mix Breakdown Doughnut ring & summary table.
  - [x] `/account` — Read-only broker portfolio connections (**Upstox**, **Zerodha Kite**, **Dhan**).

### Authentication, Persistence & Alerts
- [x] Supabase Auth flow (`/login`, `/signup`, `/forgot-password`, `/reset-password`) backed by `src/middleware.ts` & `src/lib/authProxy.ts`.
- [x] Encrypted per-user broker token storage (`AES-256-GCM` in `src/lib/upstox.ts`) and Supabase RLS migrations (`supabase/migrations/*`).
- [x] Persistent Supabase API rate-limiting & login exponential backoff (`consume_api_rate_limit`, `get_auth_login_backoff`, `record_auth_login_attempt`).
- [x] Multi-channel daily digest dispatch (`Telegram Bot API` + `.csv` spreadsheet attachment, `CallMeBot`, `Meta WhatsApp Cloud API`, `Twilio`) via `src/lib/whatsappDigest.ts` & `.github/workflows/daily-whatsapp.yml`.

### Security Hardening (`01–10` Checklist)
- [x] **01 · No Frontend Secrets:** Verified only public Supabase URL/Anon key in `NEXT_PUBLIC_*`; removed public anon key from `rateLimit.ts` HMAC fallback chain.
- [x] **02 · Auth & Role Checks:** Required authenticated user sessions on `/api/portfolio`, `/api/market/live`, `/api/fx`, `/api/predict/btst`, and `/api/alerts/daily` previews/CSVs when Supabase Auth is active; removed anonymous dev fail-open in `authorizeAlertDispatch`.
- [x] **03 · SQL & Formula Injection:** Parameterized Supabase RPCs (`set search_path = ''`, SHA-256 key validation) and CSV formula prefix escaping (`=`, `@`, `\t`, `\r`, `+`, `-`).
- [x] **04 · XSS, SSRF & Redirect Validation:** CSP, `X-Frame-Options: DENY`, `nosniff`, `COOP`/`CORP`, strict `getSafeHttpsUrl` IP/scheme filtering, and client-side broker host allowlisting (`api.upstox.com`, `kite.zerodha.com`, `auth.dhan.co`).
- [x] **05 · Secret & Cookie Integrity:** HMAC-SHA256 signing & `timingSafeEqual` verification for `broker_oauth_state` OAuth cookies (`src/lib/security.ts`).
- [x] **06 · Strict CORS & CSRF Enforcement:** Edge-compatible same-origin verification (`src/lib/origin.ts`, `src/middleware.ts`) rejecting cross-origin `OPTIONS` preflights (`403`), never returning wildcard `*`, and enforcing `Content-Type: application/json` on JSON mutation endpoints.
- [x] **07 · Secret Hygiene:** `.env` and `.env*.local` verified excluded in `.gitignore` and never committed to git history.
- [x] **08 · Rate Limiting & Anti-DDoS:** Added rate limiting on `/api/health`, in-flight Yahoo quote request coalescing, and a 5-second `MIN_FORCE_REFRESH_MS` cooldown in `src/lib/liveMarket.ts`.
- [x] **09 · IDOR Prevention:** All user watchlist & broker routes scope queries strictly by authenticated `user.id` with `Cache-Control: private, no-store`.
- [x] **10 · Tests & Audit:** Added `npm test` (`tests/security.test.ts`, 9/9 passing) and verified `npm audit` has 0 vulnerabilities.

---

## 3. Pending User Setup & Deployment Tasks

- [ ] **Set `CRON_SECRET` locally & on Vercel:** `.env.local` currently has `CRON_SECRET=` empty. Generate a strong secret and set it in `.env.local` and Vercel Project Settings → Environment Variables (`CRON_SECRET`) so production `/api/alerts/daily` & `/api/alerts/send` requests authorize cleanly instead of returning `503`.
- [ ] **Verify Vercel Environment Variables:** Ensure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TOKEN_ENCRYPTION_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, and broker credentials (`UPSTOX_*` / `ZERODHA_*` / `DHAN_*`) are populated in Vercel.
- [ ] **Apply Supabase Migrations (if not already pushed):** Run all 4 SQL files in `supabase/migrations/` against your Supabase project.
- [ ] **Commit & Push to GitHub:** Stage and push the latest security hardening, CORS/origin fixes, and `tests/` suite so Vercel deploys the hardened build.
- [ ] **Test GitHub Actions Cron Manually:** Trigger `.github/workflows/daily-whatsapp.yml` via GitHub Actions **Run workflow** to confirm Telegram delivery after deployment.

---

## 4. Future Backlog / Nice-to-Have

- [ ] **Enable Custom Watchlist Persistence in UI:** Flip `MARKET_WATCHLIST_ENABLED` in `src/app/page.tsx` once ready to expose `/api/watchlist` add/remove UI controls to signed-in users.
- [ ] **Browser E2E Tests:** Add Playwright end-to-end tests covering `/login`, theme toggle, portfolio filters, BTST slider predictions, and mobile viewport fit (`390x844`).
- [ ] **Dependency Minor Upgrades:** Safely evaluate updating minor/patch packages (`@supabase/supabase-js` `2.121.0`, `react`/`react-dom` `19.3.1`, `chart.js` `4.6.4`, `postcss` `8.5.35`) and plan future major upgrades (`next` `16.x`, `tailwindcss` `4.x`, ESLint flat CLI).
- [ ] **Observability & Error Alerts:** Wire structured error reporting (e.g., Sentry or Vercel Log Drains) for upstream Yahoo Finance, broker OAuth, and rate-limit failures.

---

## 5. Verification Commands Reference

```powershell
npm test               # Run automated security unit tests (9 tests)
npx tsc --noEmit       # Static TypeScript type verification
npm run lint           # ESLint / Next.js lint rules check
npm run build          # Full Next.js production build
npm audit              # Check dependency tree for security advisories
```
