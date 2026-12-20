import { createHash } from "node:crypto";
import {
  exchangeUpstoxAuthorizationCode,
  getUpstoxAuthorizationUrl,
  getUpstoxHoldings,
} from "@/lib/upstox";
import { BrokerApiError } from "@/lib/brokerErrors";
import type { BrokerHolding, BrokerId } from "@/lib/brokerTypes";

const DHAN_AUTH_BASE = "https://auth.dhan.co";
const DHAN_API_BASE = "https://api.dhan.co/v2";
const KITE_AUTH_BASE = "https://kite.zerodha.com/connect/login";
const KITE_API_BASE = "https://api.kite.trade";

interface BrokerCredentials {
  apiKey: string;
  apiSecret: string;
  redirectUri: string;
}

export interface BrokerToken {
  accessToken: string;
  expiresAt: string | null;
  accountId: string | null;
}

function getBrokerCredentials(broker: BrokerId): BrokerCredentials {
  const credentials =
    broker === "upstox"
      ? {
          apiKey: process.env.UPSTOX_API_KEY,
          apiSecret: process.env.UPSTOX_API_SECRET,
          redirectUri: process.env.UPSTOX_REDIRECT_URI,
        }
      : broker === "zerodha"
      ? {
          apiKey: process.env.ZERODHA_API_KEY,
          apiSecret: process.env.ZERODHA_API_SECRET,
          redirectUri: process.env.ZERODHA_REDIRECT_URI,
        }
      : {
          apiKey: process.env.DHAN_APP_ID,
          apiSecret: process.env.DHAN_APP_SECRET,
          redirectUri: process.env.DHAN_REDIRECT_URI,
        };

  const apiKey = credentials.apiKey?.trim();
  const apiSecret = credentials.apiSecret?.trim();
  const redirectUri = credentials.redirectUri?.trim();
  if (!apiKey || !apiSecret || !redirectUri) {
    throw new Error(`${broker} connection is not configured by the site administrator.`);
  }
  return { apiKey, apiSecret, redirectUri };
}

export function getBrokerId(value: string): BrokerId | null {
  if (value === "upstox" || value === "zerodha" || value === "dhan") return value;
  return null;
}

export function getBrokerLabel(broker: BrokerId): string {
  if (broker === "zerodha") return "Zerodha Kite";
  if (broker === "dhan") return "Dhan";
  return "Upstox";
}

export function getBrokerRedirectUri(broker: BrokerId): string {
  return getBrokerCredentials(broker).redirectUri;
}

export function getBrokerLoginUrl(broker: BrokerId, state: string): string {
  if (broker === "upstox") return getUpstoxAuthorizationUrl(state);
  if (broker === "dhan") {
    throw new Error("Dhan requires a consent session before redirecting.");
  }

  const { apiKey } = getBrokerCredentials(broker);
  const url = new URL(KITE_AUTH_BASE);
  url.searchParams.set("v", "3");
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("redirect_params", new URLSearchParams({ state }).toString());
  return url.toString();
}

function parseResponseData(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Broker returned an invalid response.");
  }
  const response = payload as Record<string, unknown>;
  if (response.data && typeof response.data === "object" && !Array.isArray(response.data)) {
    return response.data as Record<string, unknown>;
  }
  return response;
}

export async function beginDhanConsent(clientId: string): Promise<string> {
  const { apiKey, apiSecret } = getBrokerCredentials("dhan");
  const url = new URL(`${DHAN_AUTH_BASE}/app/generate-consent`);
  url.searchParams.set("client_id", clientId);
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
      app_id: apiKey,
      app_secret: apiSecret,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    throw new BrokerApiError("Dhan could not start the account-consent flow.", response.status);
  }

  const data = parseResponseData(await response.json());
  if (typeof data.consentAppId !== "string" || !data.consentAppId) {
    throw new Error("Dhan did not return a consent session.");
  }
  const loginUrl = new URL(`${DHAN_AUTH_BASE}/login/consentApp-login`);
  loginUrl.searchParams.set("consentAppId", data.consentAppId);
  return loginUrl.toString();
}

export async function exchangeBrokerAuthorization(
  broker: BrokerId,
  params: URLSearchParams,
  expectedDhanClientId?: string
): Promise<BrokerToken> {
  if (broker === "upstox") {
    const code = params.get("code");
    if (!code) throw new Error("Upstox did not return an authorization code.");
    const token = await exchangeUpstoxAuthorizationCode(code);
    return { ...token, accountId: null };
  }

  if (broker === "zerodha") {
    const requestToken = params.get("request_token");
    if (!requestToken) throw new Error("Zerodha did not return a request token.");
    const { apiKey, apiSecret } = getBrokerCredentials(broker);
    const checksum = createHash("sha256")
      .update(`${apiKey}${requestToken}${apiSecret}`)
      .digest("hex");
    const response = await fetch(`${KITE_API_BASE}/session/token`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        "X-Kite-Version": "3",
      },
      body: new URLSearchParams({
        api_key: apiKey,
        request_token: requestToken,
        checksum,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      throw new BrokerApiError("Zerodha authorization could not be completed.", response.status);
    }
    const data = parseResponseData(await response.json());
    if (typeof data.access_token !== "string" || !data.access_token) {
      throw new Error("Zerodha did not return an access token.");
    }
    return {
      accessToken: data.access_token,
      expiresAt: null,
      accountId: typeof data.user_id === "string" ? data.user_id : null,
    };
  }

  const tokenId = params.get("tokenId");
  if (!tokenId || !expectedDhanClientId) {
    throw new Error("Dhan did not return a valid consent response.");
  }
  const { apiKey, apiSecret } = getBrokerCredentials("dhan");
  const url = new URL(`${DHAN_AUTH_BASE}/app/consumeApp-consent`);
  url.searchParams.set("tokenId", tokenId);
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
      app_id: apiKey,
      app_secret: apiSecret,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    throw new BrokerApiError("Dhan authorization could not be completed.", response.status);
  }
  const data = parseResponseData(await response.json());
  if (typeof data.accessToken !== "string" || !data.accessToken) {
    throw new Error("Dhan did not return an access token.");
  }
  const accountId = typeof data.dhanClientId === "string" ? data.dhanClientId : "";
  if (accountId !== expectedDhanClientId) {
    throw new Error("Dhan authorization did not match the account ID used to start the connection.");
  }
  const expiry = typeof data.expiryTime === "string" ? Date.parse(data.expiryTime) : NaN;
  return {
    accessToken: data.accessToken,
    expiresAt: Number.isFinite(expiry) ? new Date(expiry).toISOString() : null,
    accountId,
  };
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function mapHoldings(
  rows: unknown[],
  fields: {
    ticker: string;
    name?: string;
    exchange?: string;
    quantity: string;
    averagePrice: string;
    lastPrice?: string;
    pnl?: string;
    dayChangePercentage?: string;
  }
): BrokerHolding[] {
  return rows.map((row) => {
    if (!row || typeof row !== "object") throw new Error("Broker returned an invalid holding.");
    const item = row as Record<string, unknown>;
    const rawTicker = item[fields.ticker];
    const ticker = typeof rawTicker === "string" ? rawTicker : "";
    const rawName = fields.name ? item[fields.name] : null;
    const rawExchange = fields.exchange ? item[fields.exchange] : null;
    const quantity = finiteNumber(item[fields.quantity]);
    const averagePrice = finiteNumber(item[fields.averagePrice]);
    const lastPrice = fields.lastPrice ? finiteNumber(item[fields.lastPrice]) : null;
    if (!ticker || quantity === null || averagePrice === null) {
      throw new Error("Broker returned a holding with incomplete quantity or average-price data.");
    }
    const pnl = fields.pnl ? finiteNumber(item[fields.pnl]) : null;
    return {
      ticker,
      name: typeof rawName === "string" ? rawName : ticker,
      exchange: typeof rawExchange === "string" ? rawExchange : "",
      quantity,
      averagePrice,
      lastPrice,
      investedValue: averagePrice * quantity,
      marketValue: lastPrice === null ? null : lastPrice * quantity,
      pnl: pnl ?? (lastPrice === null ? null : (lastPrice - averagePrice) * quantity),
      dayChangePercentage: fields.dayChangePercentage
        ? finiteNumber(item[fields.dayChangePercentage])
        : null,
    };
  });
}

async function fetchDhanHoldings(accessToken: string, clientId: string): Promise<BrokerHolding[]> {
  const response = await fetch(`${DHAN_API_BASE}/holdings`, {
    headers: {
      Accept: "application/json",
      "access-token": accessToken,
      "client-id": clientId,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    throw new BrokerApiError(
      response.status === 401
        ? "Dhan authorization has expired. Reconnect your account."
        : "Unable to retrieve holdings from Dhan.",
      response.status
    );
  }

  const payload: unknown = await response.json();
  const rows = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as Record<string, unknown>).data)
    ? ((payload as Record<string, unknown>).data as unknown[])
    : null;
  if (!rows) throw new Error("Dhan holdings response is missing its data list.");

  const holdings: Array<{
    ticker: string;
    name: string;
    exchange: string;
    quantity: number;
    averagePrice: number;
    securityId: number | null;
    lastPrice: number | null;
  }> = rows.map((row) => {
    if (!row || typeof row !== "object") throw new Error("Dhan returned an invalid holding.");
    const item = row as Record<string, unknown>;
    const ticker = typeof item.tradingSymbol === "string" ? item.tradingSymbol : "";
    const quantity = finiteNumber(item.totalQty);
    const averagePrice = finiteNumber(item.avgCostPrice);
    const securityId = finiteNumber(item.securityId);
    if (!ticker || quantity === null || averagePrice === null) {
      throw new Error("Dhan returned a holding with incomplete quantity or average-price data.");
    }
    return {
      ticker,
      name: ticker,
      exchange: typeof item.exchange === "string" ? item.exchange : "",
      quantity,
      averagePrice,
      securityId,
      lastPrice: null,
    };
  });

  const symbolsBySegment: Record<string, number[]> = {};
  for (const holding of holdings) {
    const segment = holding.exchange === "NSE" ? "NSE_EQ" : holding.exchange === "BSE" ? "BSE_EQ" : null;
    if (segment && holding.securityId !== null) {
      symbolsBySegment[segment] ??= [];
      symbolsBySegment[segment].push(holding.securityId);
    }
  }

  if (Object.keys(symbolsBySegment).length > 0) {
    const quoteResponse = await fetch(`${DHAN_API_BASE}/marketfeed/ltp`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "access-token": accessToken,
        "client-id": clientId,
      },
      body: JSON.stringify(symbolsBySegment),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!quoteResponse.ok) {
      throw new BrokerApiError("Unable to retrieve current Dhan holding prices.", quoteResponse.status);
    }
    const quotePayload = parseResponseData(await quoteResponse.json());
    for (const holding of holdings) {
      const segment = holding.exchange === "NSE" ? "NSE_EQ" : holding.exchange === "BSE" ? "BSE_EQ" : null;
      const quotes = segment ? quotePayload[segment] : null;
      const quote =
        quotes && typeof quotes === "object"
          ? (quotes as Record<string, unknown>)[String(holding.securityId)]
          : null;
      const price =
        quote && typeof quote === "object"
          ? finiteNumber((quote as Record<string, unknown>).last_price)
          : null;
      if (price !== null) holding.lastPrice = price;
    }
  }

  return holdings.map((holding) => ({
    ticker: holding.ticker,
    name: holding.name,
    exchange: holding.exchange,
    quantity: holding.quantity,
    averagePrice: holding.averagePrice,
    lastPrice: holding.lastPrice,
    investedValue: holding.averagePrice * holding.quantity,
    marketValue: holding.lastPrice === null ? null : holding.lastPrice * holding.quantity,
    pnl:
      holding.lastPrice === null
        ? null
        : (holding.lastPrice - holding.averagePrice) * holding.quantity,
    dayChangePercentage: null,
  }));
}

export async function getBrokerHoldings(
  broker: BrokerId,
  accessToken: string,
  accountId: string | null
): Promise<BrokerHolding[]> {
  if (broker === "upstox") {
    const rows = await getUpstoxHoldings(accessToken);
    return rows.map((holding) => ({
      ticker: holding.ticker,
      name: holding.name,
      exchange: holding.exchange,
      quantity: holding.quantity,
      averagePrice: holding.averagePrice,
      lastPrice: holding.lastPrice,
      investedValue: holding.investedValue,
      marketValue: holding.marketValue,
      pnl: holding.pnl,
      dayChangePercentage: holding.dayChangePercentage,
    }));
  }

  if (broker === "dhan") {
    if (!accountId) throw new Error("Dhan account ID is missing from this connection.");
    return fetchDhanHoldings(accessToken, accountId);
  }

  const { apiKey } = getBrokerCredentials(broker);
  const response = await fetch(`${KITE_API_BASE}/portfolio/holdings`, {
    headers: {
      Accept: "application/json",
      Authorization: `token ${apiKey}:${accessToken}`,
      "X-Kite-Version": "3",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    throw new BrokerApiError(
      response.status === 403
        ? "Zerodha authorization has expired. Reconnect your account."
        : "Unable to retrieve holdings from Zerodha.",
      response.status
    );
  }
  const payload: unknown = await response.json();
  const responseData = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as Record<string, unknown>).data)
    ? ((payload as Record<string, unknown>).data as unknown[])
    : null;
  if (!responseData) {
    throw new Error("Zerodha holdings response is missing its data list.");
  }
  return mapHoldings(responseData, {
    ticker: "tradingsymbol",
    name: "tradingsymbol",
    exchange: "exchange",
    quantity: "quantity",
    averagePrice: "average_price",
    lastPrice: "last_price",
    pnl: "pnl",
    dayChangePercentage: "day_change_percentage",
  });
}
