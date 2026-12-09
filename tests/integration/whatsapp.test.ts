import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { makeCustomer, makeOrder, makeProduct, makeTenant } from "./fixtures";

/**
 * WhatsApp order updates end to end against the test database, with a fake
 * Meta Cloud API (no network). env() is read lazily, so the WhatsApp settings
 * are stubbed before the service module is imported.
 */
vi.stubEnv("WHATSAPP_UPDATES_LIVE", "1");
vi.stubEnv("WHATSAPP_PROVIDER", "meta");
vi.stubEnv("WHATSAPP_API_TOKEN", "test-token");
vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "1234567890");
vi.stubEnv("WHATSAPP_API_VERSION", "v21.0");
vi.stubEnv("WHATSAPP_TEMPLATE_LANG", "en");

vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: () => { throw new Error("outside request scope"); } }));

type Call = { url: string; body: { to: string; template: { name: string; components: { parameters: { text: string }[] }[] } } };

function fakeMeta(opts: { fail?: boolean } = {}) {
  const calls: Call[] = [];
  const transport = async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    if (opts.fail) return new Response(JSON.stringify({ error: { message: "Template name does not exist in the translation", code: 132001 } }), { status: 400 });
    return new Response(JSON.stringify({ messages: [{ id: `wamid.${randomUUID()}` }] }), { status: 200 });
  };
  return { calls, transport };
}

async function putOnPlan(tenantId: string, whatsapp: boolean) {
  const plan = await db.subscriptionPlan.create({ data: { code: `wa-${randomUUID().slice(0, 8)}`, name: whatsapp ? "Business" : "Starter", entitlements: { create: [{ key: "notifications.whatsapp", enabled: whatsapp }] } } });
  await db.license.create({ data: { tenantId, planId: plan.id, licenseKey: `LIC-${randomUUID()}`, status: "ACTIVE" } });
}

async function optedInOrder(t: Awaited<ReturnType<typeof makeTenant>>, phone: string | null) {
  const p = await makeProduct(t);
  const c = await makeCustomer(t.tenant.id);
  await db.customer.update({ where: { id: c.id }, data: { name: "Adaeze Okafor" } });
  const o = await makeOrder(t.tenant.id, c.id, p.variant);
  return db.order.update({ where: { id: o.id }, data: { whatsappOptIn: Boolean(phone), whatsappPhone: phone, status: "CONFIRMED", paymentStatus: "PAID" } });
}

describe("WhatsApp order updates", async () => {
  const wa = await import("@/server/notifications/whatsapp");
  const { savePlatformSettings } = await import("@/server/platform/settings");
  let biz: Awaited<ReturnType<typeof makeTenant>>;
  let starter: Awaited<ReturnType<typeof makeTenant>>;
  const PHONE = "2348031234567";

  beforeAll(async () => {
    await db.whatsappOptOut.deleteMany({});
    await savePlatformSettings({ notifyWhatsapp: true }, randomUUID());
    biz = await makeTenant("waBiz");
    starter = await makeTenant("waStarter");
    await putOnPlan(biz.tenant.id, true);
    await putOnPlan(starter.tenant.id, false);
  });

  it("sends the approved template to an opted-in shopper and logs it as sent", async () => {
    const order = await optedInOrder(biz, PHONE);
    const meta = fakeMeta();
    const r = await wa.sendOrderWhatsapp(order.id, "confirmed", {}, meta.transport);
    expect(r.sent).toBe(true);
    expect(meta.calls).toHaveLength(1);
    expect(meta.calls[0].url).toBe("https://graph.facebook.com/v21.0/1234567890/messages");
    expect(meta.calls[0].body.to).toBe(PHONE);
    expect(meta.calls[0].body.template.name).toBe("oja_order_confirmed");
    const params = meta.calls[0].body.template.components[0].parameters.map((p) => p.text);
    expect(params[0]).toBe("Adaeze"); // first name only
    expect(params[1]).toBe(order.orderNumber);
    expect(params[4]).toContain(`/track/${order.trackingToken}`);
    const log = await db.notification.findFirstOrThrow({ where: { tenantId: biz.tenant.id, channel: "WHATSAPP" }, orderBy: { createdAt: "desc" } });
    expect(log).toMatchObject({ status: "SENT", templateKey: "oja_order_confirmed", recipient: PHONE });
    expect(log.providerRef).toMatch(/^wamid\./);

    // A delivery receipt marked failed by Meta is reflected in the log.
    await wa.handleWhatsappWebhook({ entry: [{ changes: [{ value: { statuses: [{ id: log.providerRef!, status: "failed", errors: [{ title: "Message undeliverable", code: 131026 }] }] } }] }] });
    expect((await db.notification.findUniqueOrThrow({ where: { id: log.id } })).status).toBe("FAILED");
  });

  it("never messages a number that replied STOP, and resumes after START", async () => {
    const order = await optedInOrder(biz, "2348099990000");
    await wa.handleWhatsappWebhook({ entry: [{ changes: [{ value: { messages: [{ from: "2348099990000", type: "text", text: { body: " stop " } }] } }] }] });
    const meta = fakeMeta();
    const r = await wa.sendOrderWhatsapp(order.id, "dispatched", { riderInfo: "Your rider is Musa." }, meta.transport);
    expect(r).toMatchObject({ sent: false, reason: "opted_out" });
    expect(meta.calls).toHaveLength(0);

    await wa.handleWhatsappWebhook({ entry: [{ changes: [{ value: { messages: [{ from: "2348099990000", type: "text", text: { body: "START" } }] } }] }] });
    expect((await wa.sendOrderWhatsapp(order.id, "dispatched", {}, meta.transport)).sent).toBe(true);
  });

  it("sends nothing without opt-in, on a plan without the feature, or with the vendor switch off", async () => {
    const meta = fakeMeta();
    const noOptIn = await optedInOrder(biz, null);
    expect(await wa.sendOrderWhatsapp(noOptIn.id, "delivered", {}, meta.transport)).toMatchObject({ sent: false, reason: "no_opt_in" });

    const starterOrder = await optedInOrder(starter, PHONE);
    expect(await wa.sendOrderWhatsapp(starterOrder.id, "delivered", {}, meta.transport)).toMatchObject({ sent: false, reason: "disabled" });

    await db.store.update({ where: { tenantId: biz.tenant.id }, data: { whatsappUpdates: false } });
    const switchedOff = await optedInOrder(biz, PHONE);
    expect(await wa.sendOrderWhatsapp(switchedOff.id, "delivered", {}, meta.transport)).toMatchObject({ sent: false, reason: "disabled" });
    await db.store.update({ where: { tenantId: biz.tenant.id }, data: { whatsappUpdates: true } });

    expect(meta.calls).toHaveLength(0);
  });

  it("records Meta's error message when a send is rejected", async () => {
    const order = await optedInOrder(biz, PHONE);
    const r = await wa.sendOrderWhatsapp(order.id, "delivered", {}, fakeMeta({ fail: true }).transport);
    expect(r).toMatchObject({ sent: false, reason: "provider_error" });
    const log = await db.notification.findFirstOrThrow({ where: { tenantId: biz.tenant.id, templateKey: "oja_order_delivered" }, orderBy: { createdAt: "desc" } });
    expect(log.status).toBe("FAILED");
    expect(log.error).toContain("132001");
  });
});
