import "server-only";
import { createHmac } from "node:crypto";
import { after } from "next/server";
import { db } from "../db";
import { env, integrations } from "../env";
import { safeEqual } from "../crypto";
import { getTenantEntitlements } from "../entitlements/service";
import { getPlatformSettings } from "../platform/settings";
import { primaryStoreUrl } from "../tenancy/domains";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { toWhatsappNumber } from "@/lib/phone";

/**
 * WhatsApp order updates through Meta's WhatsApp Cloud API.
 *
 * WhatsApp only allows a business to message someone first with a template
 * that Meta has approved. Each template below must be created in WhatsApp
 * Manager with exactly this name, category "Utility", language
 * WHATSAPP_TEMPLATE_LANG and this body ({{1}}… are the parameters, in order).
 * See docs/WHATSAPP.md for the setup steps.
 *
 * Rules enforced here:
 *  - shoppers are messaged only if they ticked the opt-in at checkout;
 *  - numbers that replied STOP are never messaged again;
 *  - the store's plan must include it and the vendor's switch must be on;
 *  - every attempt is logged in Notification (channel WHATSAPP), and sending
 *    never blocks or breaks an order: failures are recorded, not thrown.
 */
export const WA_TEMPLATES = {
  oja_order_confirmed: {
    body: "Hi {{1}}, thank you for your order {{2}} from {{3}}. We've received your payment of {{4}}. Track your order here: {{5}}",
    params: ["customer first name", "order number", "store name", "amount paid", "tracking link"],
  },
  oja_order_dispatched: {
    body: "Good news {{1}}! Your order {{2}} from {{3}} is on its way. {{4}} Track it here: {{5}}",
    params: ["customer first name", "order number", "store name", "rider or tracking details", "tracking link"],
  },
  oja_order_delivered: {
    body: "Hi {{1}}, your order {{2}} from {{3}} has been delivered. Thank you for shopping with us! Questions? Reply to this message or visit {{4}}",
    params: ["customer first name", "order number", "store name", "store link"],
  },
  oja_plan_renewal: {
    body: "Hi {{1}}, your Oja {{2}} plan for {{3}} renews on {{4}}. Renew or manage your plan here: {{5}}",
    params: ["owner first name", "plan name", "store name", "renewal date", "billing link"],
  },
} as const;

export type WaTemplate = keyof typeof WA_TEMPLATES;

type Transport = (url: string, init: RequestInit) => Promise<Response>;

const STOP_WORDS = new Set(["STOP", "UNSUBSCRIBE", "STOP ALL", "CANCEL", "OPT OUT", "OPTOUT"]);
const START_WORDS = new Set(["START", "SUBSCRIBE", "UNSTOP"]);

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;
/** WhatsApp rejects template parameters containing newlines, tabs or 4+ spaces. */
const clean = (v: string) => v.replace(/[\r\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim().slice(0, 900) || "-";

/** Fill a template body with its parameters (what the shopper will read). */
export function renderWaTemplate(template: WaTemplate, params: string[]) {
  return WA_TEMPLATES[template].body.replace(/\{\{(\d+)\}\}/g, (_, n) => clean(params[Number(n) - 1] ?? ""));
}

/** The Cloud API request body for a template message. */
export function waTemplatePayload(to: string, template: WaTemplate, params: string[], lang = env().WHATSAPP_TEMPLATE_LANG) {
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "template",
    template: {
      name: template,
      language: { code: lang },
      components: [{ type: "body", parameters: params.map((p) => ({ type: "text", text: clean(p) })) }],
    },
  };
}

/**
 * Send one approved template message. Never throws: returns the outcome and
 * records it in the Notification log.
 */
export async function sendWhatsappTemplate(opts: { to: string | null | undefined; template: WaTemplate; params: string[]; tenantId?: string | null; transport?: Transport }) {
  const to = toWhatsappNumber(opts.to);
  const body = renderWaTemplate(opts.template, opts.params);
  const log = (status: "QUEUED" | "SKIPPED" | "FAILED", error?: string) =>
    db.notification.create({ data: { tenantId: opts.tenantId ?? null, channel: "WHATSAPP", templateKey: opts.template, recipient: to ?? String(opts.to ?? "").slice(0, 40), body, status, error: error ?? null } });

  if (!to) {
    await log("SKIPPED", "Not a valid WhatsApp number");
    return { sent: false as const, reason: "invalid_number" };
  }
  if (!integrations().whatsapp) {
    await log("SKIPPED", "WhatsApp provider not configured (WHATSAPP_PROVIDER=meta, WHATSAPP_API_TOKEN, WHATSAPP_PHONE_NUMBER_ID)");
    return { sent: false as const, reason: "not_configured" };
  }
  if (await db.whatsappOptOut.findUnique({ where: { phone: to } })) {
    await log("SKIPPED", "Recipient replied STOP");
    return { sent: false as const, reason: "opted_out" };
  }

  const record = await log("QUEUED");
  const e = env();
  try {
    const res = await (opts.transport ?? fetch)(`https://graph.facebook.com/${e.WHATSAPP_API_VERSION}/${e.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${e.WHATSAPP_API_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify(waTemplatePayload(to, opts.template, opts.params)),
      signal: AbortSignal.timeout(10_000),
    });
    const json = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string; code?: number } };
    if (!res.ok || !json.messages?.[0]?.id) {
      const msg = json.error?.message ? `${json.error.message}${json.error.code ? ` (code ${json.error.code})` : ""}` : `HTTP ${res.status}`;
      await db.notification.update({ where: { id: record.id }, data: { status: "FAILED", error: msg.slice(0, 500) } });
      return { sent: false as const, reason: "provider_error", error: msg };
    }
    await db.notification.update({ where: { id: record.id }, data: { status: "SENT", sentAt: new Date(), providerRef: json.messages[0].id } });
    return { sent: true as const, id: record.id, messageId: json.messages[0].id };
  } catch (err) {
    await db.notification.update({ where: { id: record.id }, data: { status: "FAILED", error: (err as Error).message.slice(0, 500) } });
    return { sent: false as const, reason: "network_error" };
  }
}

/** True when this store may send WhatsApp updates: platform configured + enabled, plan includes it, vendor switch on. */
export async function whatsappUpdatesEnabled(tenantId: string) {
  if (!integrations().whatsapp) return false;
  const [settings, ents, store] = await Promise.all([getPlatformSettings(), getTenantEntitlements(tenantId), db.store.findUnique({ where: { tenantId }, select: { whatsappUpdates: true } })]);
  return settings.notifyWhatsapp && ents["notifications.whatsapp"].enabled && (store?.whatsappUpdates ?? false);
}

/** Can shoppers be offered the opt-in at checkout? (Same rules; used by the storefront.) */
export const whatsappOptInAvailable = whatsappUpdatesEnabled;

/** Run after the response is sent when inside a request; otherwise run now. Never throws. */
export function queueWhatsapp(task: () => Promise<unknown>) {
  const safe = () => task().catch((e) => console.error(JSON.stringify({ level: "error", event: "whatsapp.task_failed", error: (e as Error).message })));
  try {
    after(safe);
    return Promise.resolve();
  } catch {
    return safe();
  }
}

/** WhatsApp update for an order event, if the shopper opted in and the store allows it. */
export async function sendOrderWhatsapp(orderId: string, event: "confirmed" | "dispatched" | "delivered", extra: { riderInfo?: string } = {}, transport?: Transport) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: { tenantId: true, orderNumber: true, totalMinor: true, currency: true, trackingToken: true, whatsappOptIn: true, whatsappPhone: true, customer: { select: { name: true } }, tenant: { select: { slug: true, businessName: true, store: { select: { name: true } } } } },
  });
  if (!order || !order.whatsappOptIn || !order.whatsappPhone) return { sent: false as const, reason: "no_opt_in" };
  if (!(await whatsappUpdatesEnabled(order.tenantId))) return { sent: false as const, reason: "disabled" };
  const storeName = order.tenant.store?.name ?? order.tenant.businessName;
  const name = firstName(order.customer.name);
  // Canonical store address from the database (no request needed: this runs after the response or in jobs).
  const base = (await primaryStoreUrl(order.tenantId)) ?? `${env().APP_URL}/store/${order.tenant.slug}`;
  const track = `${base}/track/${order.trackingToken}`;
  const template: WaTemplate = event === "confirmed" ? "oja_order_confirmed" : event === "dispatched" ? "oja_order_dispatched" : "oja_order_delivered";
  const params =
    event === "confirmed"
      ? [name, order.orderNumber, storeName, formatMoney(order.totalMinor, order.currency), track]
      : event === "dispatched"
        ? [name, order.orderNumber, storeName, extra.riderInfo || "Your delivery is being handled by the store.", track]
        : [name, order.orderNumber, storeName, base];
  return sendWhatsappTemplate({ to: order.whatsappPhone, template, params, tenantId: order.tenantId, transport });
}

/** Plan renewal reminder to the vendor's business phone (sent alongside the email). */
export async function sendRenewalWhatsapp(opts: { tenantId: string; phone: string | null; ownerName: string; planName: string; storeName: string; renewsOn: Date | null }, transport?: Transport) {
  if (!opts.phone || !integrations().whatsapp || !(await getPlatformSettings()).notifyWhatsapp) return { sent: false as const, reason: "disabled" };
  return sendWhatsappTemplate({
    to: opts.phone,
    template: "oja_plan_renewal",
    params: [firstName(opts.ownerName), opts.planName, opts.storeName, opts.renewsOn ? formatDate(opts.renewsOn) : "soon", `${env().APP_URL}/vendor/billing`],
    tenantId: opts.tenantId,
    transport,
  });
}

/* ── Webhook (delivery receipts and STOP replies) ─────────────────────── */

/** Meta signs webhook bodies with the app secret: X-Hub-Signature-256: sha256=<hex>. */
export function verifyWhatsappSignature(rawBody: string, header: string | null, appSecret = env().WHATSAPP_APP_SECRET) {
  if (!appSecret || !header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  return safeEqual(header.slice(7), expected);
}

type WebhookPayload = {
  entry?: { changes?: { value?: { statuses?: { id: string; status: string; errors?: { title?: string; message?: string; code?: number }[] }[]; messages?: { from: string; type: string; text?: { body?: string } }[] } }[] }[];
};

/** Apply delivery statuses to the log and honour STOP / START replies. Returns counts for logging. */
export async function handleWhatsappWebhook(payload: WebhookPayload) {
  let statuses = 0;
  let optOuts = 0;
  let optIns = 0;
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const v = change.value ?? {};
      for (const s of v.statuses ?? []) {
        statuses++;
        if (s.status === "failed") {
          const err = s.errors?.[0];
          await db.notification.updateMany({ where: { providerRef: s.id, channel: "WHATSAPP" }, data: { status: "FAILED", error: `${err?.title ?? "Delivery failed"}${err?.code ? ` (code ${err.code})` : ""}`.slice(0, 500) } });
        } else if (s.status === "delivered" || s.status === "read") {
          await db.notification.updateMany({ where: { providerRef: s.id, channel: "WHATSAPP" }, data: { status: "SENT", readAt: s.status === "read" ? new Date() : undefined } });
        }
      }
      for (const m of v.messages ?? []) {
        const word = (m.text?.body ?? "").trim().toUpperCase();
        const phone = toWhatsappNumber(`+${m.from}`);
        if (!phone) continue;
        if (STOP_WORDS.has(word)) {
          await db.whatsappOptOut.upsert({ where: { phone }, create: { phone }, update: {} });
          optOuts++;
        } else if (START_WORDS.has(word)) {
          await db.whatsappOptOut.deleteMany({ where: { phone } });
          optIns++;
        }
      }
    }
  }
  return { statuses, optOuts, optIns };
}
