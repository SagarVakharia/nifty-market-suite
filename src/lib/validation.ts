export interface BtstInput {
  giftNifty: number;
  spPct: number;
  indiaVix: number;
  usdInr: number;
}

const ALLOWED_KEYS = new Set(["giftNifty", "spPct", "indiaVix", "usdInr"]);

export function validateBtstInput(body: unknown): { ok: true; data: BtstInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }
  const obj = body as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!ALLOWED_KEYS.has(key) || key === "__proto__" || key === "constructor" || key === "prototype") {
      return { ok: false, error: "Unexpected or disallowed field in request." };
    }
  }
  const checks: Array<[keyof BtstInput, number, number, string]> = [
    ["giftNifty", 10000, 50000, "GIFT Nifty"],
    ["spPct", -20, 20, "S&P 500 %"],
    ["indiaVix", 5, 90, "India VIX"],
    ["usdInr", 50, 150, "USD/INR"]
  ];
  const parsed: Partial<BtstInput> = {};
  for (const [key, min, max, label] of checks) {
    const v = obj[key];
    if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) {
      return { ok: false, error: `${label} must be a finite number between ${min} and ${max}.` };
    }
    parsed[key] = v;
  }
  return { ok: true, data: parsed as BtstInput };
}
