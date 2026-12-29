import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import type { NextRequest } from "next/server";
import {
  authorizeAlertDispatch,
  getSafeHttpsUrl,
  requireJsonContentType,
  safeTokenEquals,
  signPayload,
  verifySameOrigin,
  verifySignedPayload,
} from "../src/lib/security";
import { checkRateLimit } from "../src/lib/rateLimit";
import { decryptAccessToken, encryptAccessToken } from "../src/lib/upstox";
import { validateBtstInput } from "../src/lib/validation";
import { buildSwingCsv } from "../src/lib/whatsappDigest";
import { readAuthCredentials, readAuthEmailOnly } from "../src/lib/authProxy";
import { getCachedValue } from "../src/lib/cache";

function makeMockNextRequest(
  url: string,
  options?: { method?: string; headers?: Record<string, string>; bodyText?: string }
): NextRequest {
  const parsed = new URL(url);
  const headers = new Headers(options?.headers);
  const body =
    options?.bodyText !== undefined
      ? new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode(options.bodyText));
            controller.close();
          },
        })
      : null;
  return {
    method: options?.method ?? "POST",
    url,
    headers,
    nextUrl: parsed,
    body,
  } as unknown as NextRequest;
}

test("getSafeHttpsUrl blocks HTTP, localhost, metadata IP, and RFC1918 SSRF targets", () => {
  const fallback = "https://open.er-api.com/v6/latest/USD";
  assert.equal(getSafeHttpsUrl("http://open.er-api.com/v6/latest/USD", fallback), fallback);
  assert.equal(getSafeHttpsUrl("https://localhost/secret", fallback), fallback);
  assert.equal(getSafeHttpsUrl("https://127.0.0.1/secret", fallback), fallback);
  assert.equal(getSafeHttpsUrl("https://169.254.169.254/latest/meta-data", fallback), fallback);
  assert.equal(getSafeHttpsUrl("https://10.0.0.1/internal", fallback), fallback);
  assert.equal(getSafeHttpsUrl("https://192.168.1.10/admin", fallback), fallback);
  assert.equal(getSafeHttpsUrl("https://172.16.0.5/admin", fallback), fallback);
  assert.equal(
    getSafeHttpsUrl("https://api.example.com/rates", fallback),
    "https://api.example.com/rates"
  );
});

test("safeTokenEquals compares equal and unequal strings in constant time", () => {
  assert.equal(safeTokenEquals("super-secret-123", "super-secret-123"), true);
  assert.equal(safeTokenEquals("super-secret-123", "super-secret-124"), false);
  assert.equal(safeTokenEquals("short", "longer-token"), false);
});

test("signPayload and verifySignedPayload detect tampering", () => {
  process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  const signed = signPayload(JSON.stringify({ userId: "user-1", broker: "dhan" }));
  assert.equal(
    verifySignedPayload(signed),
    JSON.stringify({ userId: "user-1", broker: "dhan" })
  );

  const [payload, sig] = signed.split(".");
  const tamperedPayload = Buffer.from(
    JSON.stringify({ userId: "user-2", broker: "dhan" })
  ).toString("base64url");
  assert.equal(verifySignedPayload(`${tamperedPayload}.${sig}`), null);
  assert.equal(verifySignedPayload(`${payload}.tampered`), null);
  assert.equal(verifySignedPayload("unsigned-json"), null);
});

test("encryptAccessToken and decryptAccessToken protect broker secrets with AES-256-GCM", () => {
  process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  const encrypted = encryptAccessToken("broker-access-token-xyz");
  assert.notEqual(encrypted.ciphertext, "broker-access-token-xyz");
  assert.equal(
    decryptAccessToken(encrypted.ciphertext, encrypted.iv, encrypted.authTag),
    "broker-access-token-xyz"
  );
  assert.throws(() =>
    decryptAccessToken(encrypted.ciphertext, encrypted.iv, randomBytes(16).toString("base64"))
  );
});

test("verifySameOrigin and requireJsonContentType block cross-origin and simple-form CSRF", () => {
  const sameOriginReq = makeMockNextRequest("https://app.example.com/api/watchlist", {
    headers: {
      origin: "https://app.example.com",
      "content-type": "application/json; charset=utf-8",
    },
  });
  assert.equal(verifySameOrigin(sameOriginReq), true);
  assert.equal(requireJsonContentType(sameOriginReq), true);

  const evilOriginReq = makeMockNextRequest("https://app.example.com/api/watchlist", {
    headers: {
      origin: "https://evil.example.net",
      "content-type": "text/plain",
    },
  });
  assert.equal(verifySameOrigin(evilOriginReq), false);
  assert.equal(requireJsonContentType(evilOriginReq), false);

  const missingOriginReq = makeMockNextRequest("https://app.example.com/api/watchlist");
  assert.equal(verifySameOrigin(missingOriginReq), false);
});

test("authorizeAlertDispatch never fails open for unauthenticated requests", () => {
  const env = process.env as Record<string, string | undefined>;
  const origEnv = env.NODE_ENV;
  const origSecret = env.CRON_SECRET;

  try {
    env.NODE_ENV = "development";
    delete env.CRON_SECRET;
    const anonDevReq = makeMockNextRequest("http://localhost:3000/api/alerts/send");
    assert.equal(authorizeAlertDispatch(anonDevReq, false).ok, false);
    assert.equal(authorizeAlertDispatch(anonDevReq, true).ok, true);

    env.NODE_ENV = "production";
    assert.deepEqual(authorizeAlertDispatch(anonDevReq, true), {
      ok: false,
      status: 503,
      error: "Alert dispatch requires CRON_SECRET to be configured in production.",
    });

    env.CRON_SECRET = "my-strong-cron-secret";
    const badCronReq = makeMockNextRequest("https://app.example.com/api/alerts/send", {
      headers: { authorization: "Bearer wrong" },
    });
    assert.equal(authorizeAlertDispatch(badCronReq, true).ok, false);

    const goodCronReq = makeMockNextRequest("https://app.example.com/api/alerts/send", {
      headers: { authorization: "Bearer my-strong-cron-secret" },
    });
    assert.equal(authorizeAlertDispatch(goodCronReq, false).ok, true);
  } finally {
    env.NODE_ENV = origEnv;
    if (origSecret === undefined) delete env.CRON_SECRET;
    else env.CRON_SECRET = origSecret;
  }
});

test("validateBtstInput blocks prototype pollution and out-of-range inputs", () => {
  const polluted = JSON.parse(
    '{"giftNifty":25600,"spPct":1.2,"indiaVix":14,"usdInr":85,"__proto__":{"polluted":true}}'
  );
  assert.equal(validateBtstInput(polluted).ok, false);
  assert.equal(
    validateBtstInput({ giftNifty: 999999, spPct: 1, indiaVix: 14, usdInr: 85 }).ok,
    false
  );
  assert.equal(
    validateBtstInput({ giftNifty: 25600, spPct: 1.2, indiaVix: 14, usdInr: 85 }).ok,
    true
  );
});

test("buildSwingCsv neutralizes spreadsheet formula injection", () => {
  const csv = buildSwingCsv([
    {
      ticker: "=CMD()",
      name: "+EVIL",
      sector: "@SUM(A1)",
      horizon: "2-10D",
      cmp: 100,
      buyZone: "95-100",
      target: 120,
      stopLoss: 90,
      upsidePct: 20,
      rr: "2x",
      thesis: "-malicious",
      color: "#000",
    },
  ]);
  assert.ok(csv.includes("'=CMD()"));
  assert.ok(csv.includes("'+EVIL"));
  assert.ok(csv.includes("'@SUM(A1)"));
  assert.ok(csv.includes("'-malicious"));
});

test("checkRateLimit enforces request caps in local fallback mode", async () => {
  const env = process.env as Record<string, string | undefined>;
  const origEnv = env.NODE_ENV;
  const origUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const origRole = env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    env.NODE_ENV = "test";
    delete env.NEXT_PUBLIC_SUPABASE_URL;
    delete env.SUPABASE_SERVICE_ROLE_KEY;
    const key = `test-limit-${Date.now()}`;
    const r1 = await checkRateLimit(key, 2, 60_000);
    const r2 = await checkRateLimit(key, 2, 60_000);
    const r3 = await checkRateLimit(key, 2, 60_000);
    assert.equal(r1.allowed, true);
    assert.equal(r2.allowed, true);
    assert.equal(r3.allowed, false);
    assert.ok(r3.retryAfterSec >= 1);
  } finally {
    env.NODE_ENV = origEnv;
    if (origUrl !== undefined) env.NEXT_PUBLIC_SUPABASE_URL = origUrl;
    if (origRole !== undefined) env.SUPABASE_SERVICE_ROLE_KEY = origRole;
  }
});

test("readAuthCredentials and readAuthEmailOnly block mass-assignment and prototype keys", async () => {
  const adminSignupReq = makeMockNextRequest("https://app.example.com/api/auth/signup", {
    headers: {
      origin: "https://app.example.com",
      "content-type": "application/json",
    },
    bodyText: JSON.stringify({
      email: "User@Example.com",
      password: "strongpassword123",
      role: "admin",
    }),
  });
  await assert.rejects(() => readAuthCredentials(adminSignupReq), {
    message: "Unexpected field in authentication request.",
  });

  const protoReq = makeMockNextRequest("https://app.example.com/api/auth/forgot-password", {
    headers: {
      origin: "https://app.example.com",
      "content-type": "application/json",
    },
    bodyText: '{"email":"user@example.com","__proto__":{"admin":true}}',
  });
  await assert.rejects(() => readAuthEmailOnly(protoReq), {
    message: "Unexpected field in authentication request.",
  });

  const validForgotReq = makeMockNextRequest("https://app.example.com/api/auth/forgot-password", {
    headers: {
      origin: "https://app.example.com",
      "content-type": "application/json",
    },
    bodyText: '{"email":"  Test@Example.COM "}',
  });
  assert.equal(await readAuthEmailOnly(validForgotReq), "test@example.com");
});

test("getCachedValue deduplicates concurrent in-flight calls and caches warm hits", async () => {
  const key = `test:cache:${Date.now()}`;
  let executions = 0;
  const loader = async () => {
    executions += 1;
    await new Promise((resolve) => setTimeout(resolve, 25));
    return { value: "fresh", runs: executions };
  };

  const [a, b, c] = await Promise.all([
    getCachedValue(key, 30, loader),
    getCachedValue(key, 30, loader),
    getCachedValue(key, 30, loader),
  ]);

  assert.equal(executions, 1);
  assert.deepEqual(a, { value: "fresh", runs: 1 });
  assert.deepEqual(b, a);
  assert.deepEqual(c, a);

  const warm = await getCachedValue(key, 30, loader);
  assert.equal(executions, 1);
  assert.deepEqual(warm, a);
});
