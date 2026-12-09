import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { safeEqual } from "@/server/crypto";
import { logEvent } from "@/server/log";
import { handleWhatsappWebhook, verifyWhatsappSignature } from "@/server/notifications/whatsapp";

/**
 * Meta WhatsApp Cloud API webhook: https://<app host>/api/webhooks/whatsapp
 *   GET  : subscription check (hub.verify_token must equal WHATSAPP_VERIFY_TOKEN)
 *   POST : delivery receipts and inbound replies (signed with WHATSAPP_APP_SECRET)
 */
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const expected = env().WHATSAPP_VERIFY_TOKEN;
  const given = sp.get("hub.verify_token") ?? "";
  if (sp.get("hub.mode") === "subscribe" && expected && given && safeEqual(given, expected)) {
    return new Response(sp.get("hub.challenge") ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWhatsappSignature(raw, req.headers.get("x-hub-signature-256"))) {
    logEvent("warn", "whatsapp.webhook_bad_signature");
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  try {
    const result = await handleWhatsappWebhook(JSON.parse(raw));
    if (result.optOuts || result.optIns) logEvent("info", "whatsapp.opt_changes", result);
  } catch (e) {
    // Acknowledge anyway: Meta retries failures for days; the error is in our logs.
    logEvent("error", "whatsapp.webhook_failed", { error: (e as Error).message });
  }
  return NextResponse.json({ ok: true });
}
