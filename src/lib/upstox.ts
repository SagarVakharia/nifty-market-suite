import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { BrokerApiError } from "@/lib/brokerErrors";

const UPSTOX_API_BASE = "https://api.upstox.com/v2";

export interface UpstoxHolding {
  ticker: string;
  name: string;
  exchange: string;
  quantity: number;
  averagePrice: number;
  lastPrice: number;
  investedValue: number;
  marketValue: number;
  pnl: number;
  dayChange: number;
  dayChangePercentage: number;
}

export function getUpstoxConfig() {
  const clientId = process.env.UPSTOX_API_KEY?.trim();
  const clientSecret = process.env.UPSTOX_API_SECRET?.trim();
  const redirectUri = process.env.UPSTOX_REDIRECT_URI?.trim();
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error("Upstox OAuth configuration is incomplete.");
  }
  return { clientId, clientSecret, redirectUri };
}

function getEncryptionKey(): Buffer {
  const encoded = process.env.TOKEN_ENCRYPTION_KEY;
  if (!encoded) throw new Error("TOKEN_ENCRYPTION_KEY is not configured.");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) throw new Error("TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
  return key;
}

export function encryptAccessToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return {
    ciphertext: ciphertext.toString("base64"),
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
  };
}

export function decryptAccessToken(ciphertext: string, iv: string, authTag: string): string {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(iv, "base64")
  );
  decipher.setAuthTag(Buffer.from(authTag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export function getUpstoxAuthorizationUrl(state: string): string {
  const config = getUpstoxConfig();
  const url = new URL(`${UPSTOX_API_BASE}/login/authorization/dialog`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeUpstoxAuthorizationCode(code: string): Promise<{
  accessToken: string;
  expiresAt: string | null;
}> {
  const config = getUpstoxConfig();
  const body = new URLSearchParams({
    code,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    redirect_uri: config.redirectUri,
    grant_type: "authorization_code",
  });
  const response = await fetch(`${UPSTOX_API_BASE}/login/authorization/token`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    throw new BrokerApiError("Upstox authorization could not be completed.", response.status);
  }

  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object") {
    throw new Error("Upstox returned an invalid token response.");
  }
  const data = payload as Record<string, unknown>;
  const tokenData =
    data.data && typeof data.data === "object"
      ? (data.data as Record<string, unknown>)
      : data;
  if (typeof tokenData.access_token !== "string" || !tokenData.access_token) {
    throw new Error("Upstox token response did not contain an access token.");
  }

  let expiresAt: string | null = null;
  if (typeof tokenData.expires_at === "number" && Number.isFinite(tokenData.expires_at)) {
    const timestamp = tokenData.expires_at > 1_000_000_000_000
      ? tokenData.expires_at
      : tokenData.expires_at * 1000;
    expiresAt = new Date(timestamp).toISOString();
  } else if (typeof tokenData.expires_at === "string" && Number.isFinite(Date.parse(tokenData.expires_at))) {
    expiresAt = new Date(tokenData.expires_at).toISOString();
  }

  return { accessToken: tokenData.access_token, expiresAt };
}

function finiteNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

export async function getUpstoxHoldings(accessToken: string): Promise<UpstoxHolding[]> {
  const response = await fetch(`${UPSTOX_API_BASE}/portfolio/long-term-holdings`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    throw new BrokerApiError(
      response.status === 401
        ? "Upstox authorization has expired. Reconnect your account."
        : "Unable to retrieve holdings from Upstox.",
      response.status
    );
  }

  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object") {
    throw new Error("Upstox returned an invalid holdings response.");
  }
  const data = (payload as Record<string, unknown>).data;
  if (!Array.isArray(data)) {
    throw new Error("Upstox holdings response is missing its data list.");
  }

  return data.map((item: unknown) => {
    if (!item || typeof item !== "object") {
      throw new Error("Upstox returned an invalid holding.");
    }
    const holding = item as Record<string, unknown>;
    const ticker =
      typeof holding.trading_symbol === "string"
        ? holding.trading_symbol
        : typeof holding.tradingsymbol === "string"
        ? holding.tradingsymbol
        : "";
    const quantity = finiteNumber(holding.quantity);
    const averagePrice = finiteNumber(holding.average_price);
    const lastPrice = finiteNumber(holding.last_price);
    if (!ticker || quantity === null || averagePrice === null || lastPrice === null) {
      throw new Error("Upstox returned a holding with incomplete price or quantity data.");
    }

    return {
      ticker,
      name: typeof holding.company_name === "string" ? holding.company_name : ticker,
      exchange: typeof holding.exchange === "string" ? holding.exchange : "",
      quantity,
      averagePrice,
      lastPrice,
      investedValue: averagePrice * quantity,
      marketValue: lastPrice * quantity,
      pnl: finiteNumber(holding.pnl) ?? (lastPrice - averagePrice) * quantity,
      dayChange: finiteNumber(holding.day_change) ?? 0,
      dayChangePercentage: finiteNumber(holding.day_change_percentage) ?? 0,
    };
  });
}
