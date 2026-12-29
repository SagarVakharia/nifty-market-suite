import {
  DATES,
  GLOBAL_CHARTS_DATA,
  LONG_TERM_PICKS,
  STOCKS,
  SWING_SETUPS,
  type ResearchPick,
  type StockItem,
} from "@/lib/marketData";
import { getCachedValue } from "@/lib/cache";
import { getSafeHttpsUrl } from "@/lib/security";

export interface YahooQuoteResult {
  symbol: string;
  price: number;
  prevClose: number;
  change1D: number;
  pct1D: number;
  change1M: number;
  pct1M: number;
  low52: number;
  high52: number;
  labels: string[];
  series: number[];
  marketTime: string | null;
}

export interface LiveIndexQuote {
  symbol: string;
  name: string;
  price: number;
  prevClose: number;
  change1D: number;
  pct1D: number;
  labels: string[];
  values: number[];
  lastDate: string;
  color: string;
}

const SYMBOL_MAP: Record<string, string> = {
  HDFCBANK: "HDFCBANK.NS",
  BEL: "BEL.NS",
  HINDZINC: "HINDZINC.NS",
  BHEL: "BHEL.NS",
  SAIL: "SAIL.NS",
  NMDC: "NMDC.NS",
  ALLCARGO: "ALLCARGO.NS",
  IFCI: "IFCI.NS",
  IRBINVIT: "IRBINVIT.BO",
  BAJAJHIND: "BAJAJHIND.NS",
  IDEA: "IDEA.NS",
  HFCL: "HFCL.NS",
  VBL: "VBL.NS",
  ICICIAMC: "ICICIAMC.NS",
  BAJFINANCE: "BAJFINANCE.NS",
  INDHOTEL: "INDHOTEL.NS",
  "BAJAJ-AUTO": "BAJAJ-AUTO.NS",
  COALINDIA: "COALINDIA.NS",
  TEXRAIL: "TEXRAIL.NS",
  GOKEX: "GOKEX.NS",
  DWARKESH: "DWARKESH.NS",
  CHOICEIN: "CHOICEIN.NS",
};

interface CacheEntry<T> {
  fetchedAt: number;
  expiresAt: number;
  value: T;
}

const CACHE_TTL_MS = 30_000;
const MIN_FORCE_REFRESH_MS = 5_000;
const quoteCache = new Map<string, CacheEntry<YahooQuoteResult>>();
const inFlightQuotes = new Map<string, Promise<YahooQuoteResult | null>>();

function formatShortDate(unixSec: number): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    month: "short",
    day: "2-digit",
  }).format(new Date(unixSec * 1000));
}

export async function fetchYahooChart(
  symbol: string,
  forceRefresh = false
): Promise<YahooQuoteResult | null> {
  const now = Date.now();
  const cached = quoteCache.get(symbol);
  if (cached) {
    if (!forceRefresh && cached.expiresAt > now) {
      return cached.value;
    }
    if (forceRefresh && now - cached.fetchedAt < MIN_FORCE_REFRESH_MS) {
      return cached.value;
    }
  }

  const existing = inFlightQuotes.get(symbol);
  if (existing) return existing;

  const promise = (async (): Promise<YahooQuoteResult | null> => {
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
        symbol
      )}?range=1mo&interval=1d`;
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0" },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;

      const json = await res.json();
      const result = json?.chart?.result?.[0];
      const meta = result?.meta;
      const timestamps: number[] = Array.isArray(result?.timestamp) ? result.timestamp : [];
      const rawCloses: Array<number | null> = result?.indicators?.quote?.[0]?.close ?? [];

      const points: Array<{ label: string; close: number }> = [];
      for (let i = 0; i < timestamps.length; i++) {
        const c = rawCloses[i];
        if (typeof c === "number" && Number.isFinite(c)) {
          points.push({ label: formatShortDate(timestamps[i]), close: +c.toFixed(2) });
        }
      }

      const price =
        typeof meta?.regularMarketPrice === "number" && Number.isFinite(meta.regularMarketPrice)
          ? +meta.regularMarketPrice.toFixed(2)
          : points.length > 0
          ? points[points.length - 1].close
          : null;

      if (price === null) return null;

      if (points.length > 0) {
        points[points.length - 1] = {
          ...points[points.length - 1],
          close: price,
        };
      }

      const prevClose =
        points.length >= 2
          ? points[points.length - 2].close
          : typeof meta?.chartPreviousClose === "number"
          ? +meta.chartPreviousClose.toFixed(2)
          : price;

      const start1M =
        points.length >= 1
          ? points[0].close
          : typeof meta?.chartPreviousClose === "number"
          ? +meta.chartPreviousClose.toFixed(2)
          : price;

      const change1D = +(price - prevClose).toFixed(2);
      const pct1D = prevClose > 0 ? +((change1D / prevClose) * 100).toFixed(2) : 0;
      const change1M = +(price - start1M).toFixed(2);
      const pct1M = start1M > 0 ? +((change1M / start1M) * 100).toFixed(2) : 0;

      const low52 =
        typeof meta?.fiftyTwoWeekLow === "number" && Number.isFinite(meta.fiftyTwoWeekLow)
          ? +meta.fiftyTwoWeekLow.toFixed(2)
          : price;
      const high52 =
        typeof meta?.fiftyTwoWeekHigh === "number" && Number.isFinite(meta.fiftyTwoWeekHigh)
          ? +meta.fiftyTwoWeekHigh.toFixed(2)
          : price;

      const marketTime =
        typeof meta?.regularMarketTime === "number"
          ? new Date(meta.regularMarketTime * 1000).toISOString()
          : null;

      const parsed: YahooQuoteResult = {
        symbol,
        price,
        prevClose,
        change1D,
        pct1D,
        change1M,
        pct1M,
        low52,
        high52,
        labels: points.map((p) => p.label),
        series: points.map((p) => p.close),
        marketTime,
      };

      const doneAt = Date.now();
      if (quoteCache.size > 200) quoteCache.clear();
      quoteCache.set(symbol, { fetchedAt: doneAt, expiresAt: doneAt + CACHE_TTL_MS, value: parsed });
      return parsed;
    } catch {
      return null;
    } finally {
      inFlightQuotes.delete(symbol);
    }
  })();

  inFlightQuotes.set(symbol, promise);
  return promise;
}

export async function fetchLiveUsdInr(forceRefresh = false): Promise<{
  rate: number;
  source: "live" | "snapshot";
  updatedAt: string;
}> {
  return getCachedValue(
    "market:fx:usdinr:v1",
    60,
    async () => {
      try {
        const url = getSafeHttpsUrl(process.env.FX_API_URL, "https://open.er-api.com/v6/latest/USD");
        const res = await fetch(url, {
          cache: "no-store",
          signal: AbortSignal.timeout(6000),
        });
        if (!res.ok) throw new Error("FX error");
        const data = await res.json();
        const inr = Number(data?.rates?.INR);
        if (!Number.isFinite(inr) || inr < 50 || inr > 150) throw new Error("Invalid FX");
        return { rate: +inr.toFixed(4), source: "live", updatedAt: new Date().toISOString() };
      } catch {
        return { rate: 92.9955, source: "snapshot", updatedAt: "2026-11-29T00:30:00Z" };
      }
    },
    { forceRefresh, minRefreshSec: 5 }
  );
}

export async function getLivePortfolio(forceRefresh = false) {
  return getCachedValue(
    "market:portfolio:v1",
    45,
    async () => {
      const stockQuotes = await Promise.all(
        STOCKS.map((s) => fetchYahooChart(SYMBOL_MAP[s.ticker] ?? `${s.ticker}.NS`, forceRefresh))
      );

      let liveCount = 0;
      let latestMarketTime: string | null = null;
      let sharedLabels = DATES;

      const stocks: StockItem[] = STOCKS.map((base, idx) => {
        const q = stockQuotes[idx];
        if (!q) return base;
        liveCount++;
        if (q.marketTime && (!latestMarketTime || q.marketTime > latestMarketTime)) {
          latestMarketTime = q.marketTime;
        }
        if (q.labels.length >= 10) {
          sharedLabels = q.labels;
        }
        return {
          ...base,
          price: q.price,
          prevClose: q.prevClose,
          change1D: q.change1D,
          pct1D: q.pct1D,
          change1M: q.change1M,
          pct1M: q.pct1M,
          low52: q.low52,
          high52: q.high52,
          series: q.series.length >= 2 ? q.series : base.series,
        };
      });

      const [sp500, nasdaq, dax, sti, nifty, vix, fx] = await Promise.all([
        fetchYahooChart("^GSPC", forceRefresh),
        fetchYahooChart("^IXIC", forceRefresh),
        fetchYahooChart("^GDAXI", forceRefresh),
        fetchYahooChart("^STI", forceRefresh),
        fetchYahooChart("^NSEI", forceRefresh),
        fetchYahooChart("^INDIAVIX", forceRefresh),
        fetchLiveUsdInr(forceRefresh),
      ]);

      return {
        stocks,
        dates: sharedLabels,
        liveCount,
        totalCount: STOCKS.length,
        source: liveCount > 0 ? ("live" as const) : ("snapshot" as const),
        marketTime: latestMarketTime,
        fetchedAt: new Date().toISOString(),
        fx,
        pulse: {
          sp500: sp500
            ? { price: sp500.price, change1D: sp500.change1D, pct1D: sp500.pct1D, date: sp500.labels.at(-1) ?? "Live" }
            : { price: 7297.49, change1D: 114.71, pct1D: 1.6, date: "Nov 27" },
          nasdaq: nasdaq
            ? { price: nasdaq.price, change1D: nasdaq.change1D, pct1D: nasdaq.pct1D, date: nasdaq.labels.at(-1) ?? "Live" }
            : { price: 24129.5, change1D: 543.7, pct1D: 2.31, date: "Nov 27" },
          sti: sti
            ? { price: sti.price, change1D: sti.change1D, pct1D: sti.pct1D, date: sti.labels.at(-1) ?? "Live" }
            : { price: 4995.23, change1D: 32.59, pct1D: 0.66, date: "Nov 27" },
          dax: dax
            ? { price: dax.price, change1D: dax.change1D, pct1D: dax.pct1D, date: dax.labels.at(-1) ?? "Live" }
            : { price: 25441.24, change1D: 225.72, pct1D: 0.9, date: "Nov 27" },
          nifty: nifty
            ? { price: nifty.price, change1D: nifty.change1D, pct1D: nifty.pct1D, date: nifty.labels.at(-1) ?? "Live" }
            : { price: 25607.2, change1D: -277.0, pct1D: -1.07, date: "Nov 27" },
          vix: vix
            ? { price: vix.price, pct1D: vix.pct1D }
            : { price: 16.55, pct1D: 0 },
        },
      };
    },
    { forceRefresh, minRefreshSec: 5 }
  );
}

function toIndexQuote(
  q: YahooQuoteResult | null,
  fallback: {
    symbol: string;
    name: string;
    price: number;
    prevClose: number;
    change1D: number;
    pct1D: number;
    labels: string[];
    values: number[];
    lastDate: string;
    color: string;
  }
): LiveIndexQuote {
  if (!q) return fallback;
  return {
    symbol: fallback.symbol,
    name: fallback.name,
    price: q.price,
    prevClose: q.prevClose,
    change1D: q.change1D,
    pct1D: q.pct1D,
    labels: q.labels.length >= 2 ? q.labels : fallback.labels,
    values: q.series.length >= 2 ? q.series : fallback.values,
    lastDate: q.labels.at(-1) ?? fallback.lastDate,
    color: fallback.color,
  };
}

export async function getLiveMarketOverview(forceRefresh = false) {
  return getCachedValue(
    "market:overview:v1",
    45,
    async () => {
      const [sp500, nasdaq, dax, sti, nifty, sensex, vix, fxSeries, fxSpot] = await Promise.all([
        fetchYahooChart("^GSPC", forceRefresh),
        fetchYahooChart("^IXIC", forceRefresh),
        fetchYahooChart("^GDAXI", forceRefresh),
        fetchYahooChart("^STI", forceRefresh),
        fetchYahooChart("^NSEI", forceRefresh),
        fetchYahooChart("^BSESN", forceRefresh),
        fetchYahooChart("^INDIAVIX", forceRefresh),
        fetchYahooChart("USDINR=X", forceRefresh),
        fetchLiveUsdInr(forceRefresh),
      ]);

      return {
        fetchedAt: new Date().toISOString(),
        source: sp500 || nifty ? ("live" as const) : ("snapshot" as const),
        fx: {
          rate: fxSpot.rate,
          source: fxSpot.source,
          updatedAt: fxSpot.updatedAt,
          pct1D: fxSeries?.pct1D ?? 0.59,
          labels: fxSeries?.labels.length ? fxSeries.labels : GLOBAL_CHARTS_DATA.fx.labels,
          values: fxSeries?.series.length ? fxSeries.series : GLOBAL_CHARTS_DATA.fx.values,
        },
        indices: {
          sp500: toIndexQuote(sp500, {
            symbol: "^GSPC",
            name: "S&P 500",
            price: 7297.49,
            prevClose: 7182.78,
            change1D: 114.71,
            pct1D: 1.6,
            labels: GLOBAL_CHARTS_DATA.us.labels,
            values: GLOBAL_CHARTS_DATA.us.values,
            lastDate: "Nov 27",
            color: GLOBAL_CHARTS_DATA.us.color,
          }),
          nasdaq: toIndexQuote(nasdaq, {
            symbol: "^IXIC",
            name: "Nasdaq",
            price: 24129.5,
            prevClose: 23585.8,
            change1D: 543.7,
            pct1D: 2.31,
            labels: GLOBAL_CHARTS_DATA.us.labels,
            values: GLOBAL_CHARTS_DATA.us.values,
            lastDate: "Nov 27",
            color: "#10b981",
          }),
          dax: toIndexQuote(dax, {
            symbol: "^GDAXI",
            name: "Germany DAX",
            price: 25441.24,
            prevClose: 25215.52,
            change1D: 225.72,
            pct1D: 0.9,
            labels: GLOBAL_CHARTS_DATA.de.labels,
            values: GLOBAL_CHARTS_DATA.de.values,
            lastDate: "Nov 27",
            color: GLOBAL_CHARTS_DATA.de.color,
          }),
          sti: toIndexQuote(sti, {
            symbol: "^STI",
            name: "Singapore STI",
            price: 4995.23,
            prevClose: 4962.64,
            change1D: 32.59,
            pct1D: 0.66,
            labels: GLOBAL_CHARTS_DATA.sg.labels,
            values: GLOBAL_CHARTS_DATA.sg.values,
            lastDate: "Nov 27",
            color: GLOBAL_CHARTS_DATA.sg.color,
          }),
          nifty: toIndexQuote(nifty, {
            symbol: "^NSEI",
            name: "Nifty 50",
            price: 25607.2,
            prevClose: 25884.2,
            change1D: -277.0,
            pct1D: -1.07,
            labels: ["Latest"],
            values: [25607.2],
            lastDate: "Nov 27",
            color: "#6366f1",
          }),
          sensex: toIndexQuote(sensex, {
            symbol: "^BSESN",
            name: "BSE Sensex",
            price: 83339.26,
            prevClose: 84325.0,
            change1D: -985.74,
            pct1D: -1.17,
            labels: ["Latest"],
            values: [83339.26],
            lastDate: "Nov 27",
            color: "#38bdf8",
          }),
          vix: toIndexQuote(vix, {
            symbol: "^INDIAVIX",
            name: "India VIX",
            price: 16.55,
            prevClose: 16.55,
            change1D: 0,
            pct1D: 0,
            labels: ["Latest"],
            values: [16.55],
            lastDate: "Nov 27",
            color: "#f59e0b",
          }),
        },
      };
    },
    { forceRefresh, minRefreshSec: 5 }
  );
}

async function enrichPicks(picks: ResearchPick[], forceRefresh: boolean): Promise<ResearchPick[]> {
  const quotes = await Promise.all(
    picks.map((p) => fetchYahooChart(SYMBOL_MAP[p.ticker] ?? `${p.ticker}.NS`, forceRefresh))
  );
  return picks.map((p, idx) => {
    const q = quotes[idx];
    if (!q) return p;
    const upsidePct = +(((p.target - q.price) / q.price) * 100).toFixed(1);
    return {
      ...p,
      cmp: q.price,
      upsidePct,
    };
  });
}

export async function getLiveResearch(forceRefresh = false) {
  return getCachedValue(
    "market:research:v1",
    60,
    async () => {
      const [longTermPicks, swingSetups] = await Promise.all([
        enrichPicks(LONG_TERM_PICKS, forceRefresh),
        enrichPicks(SWING_SETUPS, forceRefresh),
      ]);
      return {
        longTermPicks,
        swingSetups,
        fetchedAt: new Date().toISOString(),
      };
    },
    { forceRefresh, minRefreshSec: 5 }
  );
}
