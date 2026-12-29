import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/brokerServer";
import { getLiveResearch } from "@/lib/liveMarket";
import { checkRateLimit } from "@/lib/rateLimit";
import { readJsonBody, RequestBodyError } from "@/lib/requestBody";
import {
  authorizeAlertDispatch,
  getClientIp,
  hasValidCronSecret,
  isSupabaseAuthEnabled,
  requireJsonContentType,
  verifySameOrigin,
} from "@/lib/security";
import {
  buildDailyDigest,
  buildSwingCsv,
  dispatchWhatsAppMessage,
  getConfiguredProvider,
  getConfiguredProviders,
} from "@/lib/whatsappDigest";

const NO_STORE = { "Cache-Control": "private, no-store" };

async function getSessionUser() {
  if (!isSupabaseAuthEnabled()) return null;
  return getAuthenticatedUser().catch(() => null);
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rpm = Number(process.env.RATE_LIMIT_ALERT_RPM ?? 5);
  const limit = await checkRateLimit(`daily-get:${ip}`, Number.isFinite(rpm) ? rpm : 5);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  const user = await getSessionUser();
  const hasCron = hasValidCronSecret(req);
  const format = req.nextUrl.searchParams.get("format");
  const isPreview = req.nextUrl.searchParams.get("preview") === "1";

  if (format === "csv" || isPreview) {
    if (!hasCron && isSupabaseAuthEnabled() && !user) {
      return NextResponse.json(
        { error: "Sign in or provide CRON_SECRET to access digest exports." },
        { status: 401, headers: NO_STORE }
      );
    }
  }

  if (format === "csv") {
    const research = await getLiveResearch(false);
    const csv = buildSwingCsv(research.swingSetups);
    const isoDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
    return new NextResponse(csv, {
      status: 200,
      headers: {
        ...NO_STORE,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="swing-trade-sheet-${isoDate}.csv"`,
      },
    });
  }

  const provider = getConfiguredProvider();

  if (isPreview) {
    const digest = await buildDailyDigest();
    const providers = getConfiguredProviders();
    return NextResponse.json(
      {
        preview: true,
        configured: providers.length > 0,
        provider,
        providers,
        ...digest,
      },
      { headers: NO_STORE }
    );
  }

  const auth = authorizeAlertDispatch(req, Boolean(user));
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE });
  }

  if (!provider) {
    return NextResponse.json(
      {
        error:
          "No alert provider configured. Add TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID in server environment variables or GitHub Secrets.",
      },
      { status: 503, headers: NO_STORE }
    );
  }

  try {
    const digest = await buildDailyDigest();
    const sent = await dispatchWhatsAppMessage(digest.message, {
      telegramHtml: digest.telegramHtml,
      csvContent: digest.csv,
      csvFilename: digest.csvFilename,
    });
    return NextResponse.json({ ...sent, ...digest }, { headers: NO_STORE });
  } catch (err) {
    console.error("[Daily Alert Error]", err);
    return NextResponse.json(
      { error: "Failed to dispatch daily digest via upstream provider." },
      { status: 502, headers: NO_STORE }
    );
  }
}

export async function POST(req: NextRequest) {
  const hasCron = hasValidCronSecret(req);
  if (!hasCron && !verifySameOrigin(req)) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403, headers: NO_STORE });
  }
  if (!requireJsonContentType(req)) {
    return NextResponse.json({ error: "Request must use application/json." }, { status: 400, headers: NO_STORE });
  }

  const ip = getClientIp(req);
  const rpm = Number(process.env.RATE_LIMIT_ALERT_RPM ?? 5);
  const limit = await checkRateLimit(`daily-post:${ip}`, Number.isFinite(rpm) ? rpm : 5);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Alert rate limit exceeded" },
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

  try {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400, headers: NO_STORE });
    }
    const obj = body as Record<string, unknown>;
    if (Object.keys(obj).some((key) => key !== "giftNifty" && key !== "dryRun")) {
      return NextResponse.json({ error: "Unexpected field in request." }, { status: 400, headers: NO_STORE });
    }
    if (
      obj.giftNifty !== undefined &&
      (typeof obj.giftNifty !== "number" ||
        !Number.isFinite(obj.giftNifty) ||
        obj.giftNifty < 10000 ||
        obj.giftNifty > 50000)
    ) {
      return NextResponse.json(
        { error: "GIFT Nifty must be a finite number between 10000 and 50000." },
        { status: 400, headers: NO_STORE }
      );
    }
    if (obj.dryRun !== undefined && typeof obj.dryRun !== "boolean") {
      return NextResponse.json({ error: "dryRun must be a boolean." }, { status: 400, headers: NO_STORE });
    }
    const giftNifty = obj.giftNifty as number | undefined;
    const dryRun = obj.dryRun === true;
    const user = await getSessionUser();

    if (dryRun) {
      if (!hasCron && isSupabaseAuthEnabled() && !user) {
        return NextResponse.json(
          { error: "Sign in or provide CRON_SECRET to preview digest." },
          { status: 401, headers: NO_STORE }
        );
      }
      const digest = await buildDailyDigest(giftNifty);
      const provider = getConfiguredProvider();
      const providers = getConfiguredProviders();
      return NextResponse.json(
        {
          dryRun: true,
          configured: providers.length > 0,
          provider,
          providers,
          ...digest,
        },
        { headers: NO_STORE }
      );
    }

    const auth = authorizeAlertDispatch(req, Boolean(user));
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE });
    }

    const digest = await buildDailyDigest(giftNifty);
    const provider = getConfiguredProvider();
    if (!provider) {
      return NextResponse.json(
        {
          error:
            "No alert provider configured yet. Add TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID in server environment variables.",
          previewMessage: digest.message,
        },
        { status: 503, headers: NO_STORE }
      );
    }

    const sent = await dispatchWhatsAppMessage(digest.message, {
      telegramHtml: digest.telegramHtml,
      csvContent: digest.csv,
      csvFilename: digest.csvFilename,
    });
    return NextResponse.json({ ...sent, ...digest }, { headers: NO_STORE });
  } catch (err) {
    console.error("[Daily Alert POST Error]", err);
    return NextResponse.json(
      { error: "Failed to send daily digest via upstream provider." },
      { status: 502, headers: NO_STORE }
    );
  }
}
