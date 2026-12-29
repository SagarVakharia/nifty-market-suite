import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedUser } from "@/lib/brokerServer";
import { checkRateLimit } from "@/lib/rateLimit";
import { readJsonBody, RequestBodyError } from "@/lib/requestBody";
import { requireJsonContentType, verifySameOrigin } from "@/lib/security";
import { STOCKS } from "@/lib/marketData";

const NO_STORE = { "Cache-Control": "private, no-store" };
const STOCK_TICKERS = new Set(STOCKS.map((stock) => stock.ticker));

function parseTickers(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > STOCK_TICKERS.size) return null;
  const tickers = value.map((ticker) =>
    typeof ticker === "string" ? ticker.trim().toUpperCase() : ""
  );
  if (
    tickers.some((ticker) => !STOCK_TICKERS.has(ticker)) ||
    new Set(tickers).size !== tickers.length
  ) {
    return null;
  }
  return tickers;
}

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to load your watchlist." }, { status: 401, headers: NO_STORE });
  }

  const limit = await checkRateLimit(`watchlist:${user.id}`, 60);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many watchlist requests. Try again shortly." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  const { data, error } = await createSupabaseAdminClient()
    .from("user_market_watchlists")
    .select("tickers")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) {
    if (error.code === "PGRST205") {
      console.warn("[Watchlist Fallback] user_market_watchlists table not migrated yet.");
      return NextResponse.json(
        { tickers: STOCKS.map((stock) => stock.ticker), persisted: false },
        { headers: NO_STORE }
      );
    }
    console.error("[Watchlist Load Failed]", error.code ?? "unknown");
    return NextResponse.json({ error: "Unable to load your saved watchlist." }, { status: 500, headers: NO_STORE });
  }

  const tickers = data ? parseTickers(data.tickers) : STOCKS.map((stock) => stock.ticker);
  if (!tickers) {
    console.error("[Watchlist Load Failed] invalid stored tickers");
    return NextResponse.json({ error: "Your saved watchlist data is invalid." }, { status: 500, headers: NO_STORE });
  }
  return NextResponse.json({ tickers }, { headers: NO_STORE });
}

export async function PUT(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403, headers: NO_STORE });
  }
  if (!requireJsonContentType(req)) {
    return NextResponse.json({ error: "Request must use application/json." }, { status: 400, headers: NO_STORE });
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to update your watchlist." }, { status: 401, headers: NO_STORE });
  }

  const limit = await checkRateLimit(`watchlist:${user.id}`, 60);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many watchlist updates. Try again shortly." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await readJsonBody(req, 4096);
  } catch (error) {
    if (error instanceof RequestBodyError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: NO_STORE });
    }
    throw error;
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    !Object.prototype.hasOwnProperty.call(body, "tickers")
  ) {
    return NextResponse.json({ error: "Provide only a tickers array." }, { status: 400, headers: NO_STORE });
  }

  const tickers = parseTickers((body as { tickers: unknown }).tickers);
  if (!tickers) {
    return NextResponse.json(
      { error: "Choose unique stocks from the supported market catalog." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { error } = await createSupabaseAdminClient()
    .from("user_market_watchlists")
    .upsert(
      { user_id: user.id, tickers, updated_at: new Date().toISOString() },
      { onConflict: "user_id" }
    );
  if (error) {
    console.error("[Watchlist Save Failed]", error.code ?? "unknown");
    return NextResponse.json({ error: "Unable to save your watchlist." }, { status: 500, headers: NO_STORE });
  }

  return NextResponse.json({ tickers }, { headers: NO_STORE });
}
