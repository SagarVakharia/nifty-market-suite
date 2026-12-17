import { NextRequest, NextResponse } from "next/server";
import { getLiveResearch } from "@/lib/liveMarket";
import { checkRateLimit } from "@/lib/rateLimit";
import {
  buildDailyDigest,
  buildSwingCsv,
  dispatchWhatsAppMessage,
  getConfiguredProvider,
  getConfiguredProviders,
} from "@/lib/whatsappDigest";

export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const rpm = Number(process.env.RATE_LIMIT_ALERT_RPM ?? 5);
  const limit = checkRateLimit(`daily-get:${ip}`, Number.isFinite(rpm) ? rpm : 5);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const format = req.nextUrl.searchParams.get("format");
  if (format === "csv") {
    const research = await getLiveResearch(true);
    const csv = buildSwingCsv(research.swingSetups);
    const isoDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="swing-trade-sheet-${isoDate}.csv"`,
      },
    });
  }

  const isPreview = req.nextUrl.searchParams.get("preview") === "1";
  const provider = getConfiguredProvider();

  if (isPreview) {
    const digest = await buildDailyDigest();
    const providers = getConfiguredProviders();
    return NextResponse.json({
      preview: true,
      configured: providers.length > 0,
      provider,
      providers,
      ...digest,
    });
  }

  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  if (!provider) {
    return NextResponse.json(
      {
        error:
          "No alert provider configured. Add TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID (free) in .env.local or GitHub Secrets.",
      },
      { status: 503 }
    );
  }

  try {
    const digest = await buildDailyDigest();
    const sent = await dispatchWhatsAppMessage(digest.message, {
      telegramHtml: digest.telegramHtml,
      csvContent: digest.csv,
      csvFilename: digest.csvFilename,
    });
    return NextResponse.json({ ...sent, ...digest });
  } catch (err) {
    console.error("[Daily Alert Error]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to dispatch daily digest." },
      { status: 502 }
    );
  }
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const rpm = Number(process.env.RATE_LIMIT_ALERT_RPM ?? 5);
  const limit = checkRateLimit(`daily-post:${ip}`, Number.isFinite(rpm) ? rpm : 5);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Alert rate limit exceeded" }, { status: 429 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const giftNifty =
      typeof body?.giftNifty === "number" &&
      Number.isFinite(body.giftNifty) &&
      body.giftNifty >= 10000 &&
      body.giftNifty <= 50000
        ? body.giftNifty
        : undefined;
    const dryRun = body?.dryRun === true;

    const digest = await buildDailyDigest(giftNifty);
    const provider = getConfiguredProvider();
    const providers = getConfiguredProviders();

    if (dryRun) {
      return NextResponse.json({
        dryRun: true,
        configured: providers.length > 0,
        provider,
        providers,
        ...digest,
      });
    }

    if (!provider) {
      return NextResponse.json(
        {
          error:
            "No alert provider configured yet. Add TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID (free) in .env.local and restart the dev server.",
          previewMessage: digest.message,
        },
        { status: 503 }
      );
    }

    const sent = await dispatchWhatsAppMessage(digest.message, {
      telegramHtml: digest.telegramHtml,
      csvContent: digest.csv,
      csvFilename: digest.csvFilename,
    });
    return NextResponse.json({ ...sent, ...digest });
  } catch (err) {
    console.error("[Daily Alert POST Error]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send daily digest." },
      { status: 502 }
    );
  }
}
