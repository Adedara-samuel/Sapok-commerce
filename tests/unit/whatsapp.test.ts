import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { formatWhatsappNumber, toWhatsappNumber } from "@/lib/phone";

vi.mock("@/server/db", () => ({ db: {} }));

describe("toWhatsappNumber", () => {
  it.each([
    ["08031234567", "2348031234567"],
    ["0803 123 4567", "2348031234567"],
    ["+234 803 123 4567", "2348031234567"],
    ["2348031234567", "2348031234567"],
    ["002348031234567", "2348031234567"],
    ["8031234567", "2348031234567"],
    ["09061234567", "2349061234567"],
    ["+44 7700 900123", "447700900123"],
  ])("%s → %s", (raw, out) => expect(toWhatsappNumber(raw)).toBe(out));

  it.each([[""], [null], ["12345"], ["01234567890"], ["+2341234"], ["2346031234567"], ["abc"]])("rejects %s", (raw) => {
    expect(toWhatsappNumber(raw as string | null)).toBeNull();
  });

  it("formats for display", () => {
    expect(formatWhatsappNumber("2348031234567")).toBe("+234 803 123 4567");
  });
});

describe("WhatsApp templates and webhook", async () => {
  vi.stubEnv("WHATSAPP_TEMPLATE_LANG", "en");
  const wa = await import("@/server/notifications/whatsapp");

  it("renders the exact approved wording with parameters", () => {
    expect(wa.renderWaTemplate("oja_order_confirmed", ["Ada", "SAP-1042", "Ada's Closet", "₦32,000", "https://x.test/track/t"])).toBe(
      "Hi Ada, thank you for your order SAP-1042 from Ada's Closet. We've received your payment of ₦32,000. Track your order here: https://x.test/track/t",
    );
  });

  it("builds a Cloud API template request with body parameters in order", () => {
    const p = wa.waTemplatePayload("2348031234567", "oja_order_delivered", ["Ada", "SAP-1", "Shop", "https://shop.test"], "en");
    expect(p).toMatchObject({ messaging_product: "whatsapp", to: "2348031234567", type: "template", template: { name: "oja_order_delivered", language: { code: "en" } } });
    expect(p.template.components[0].parameters.map((x) => x.text)).toEqual(["Ada", "SAP-1", "Shop", "https://shop.test"]);
  });

  it("strips characters WhatsApp rejects inside parameters", () => {
    const p = wa.waTemplatePayload("2348031234567", "oja_order_dispatched", ["Ada", "SAP-1", "Shop", "Rider:\nMusa\t(0803)", ""], "en");
    expect(p.template.components[0].parameters[3].text).toBe("Rider: Musa (0803)");
    expect(p.template.components[0].parameters[4].text).toBe("-");
  });

  it("every template's parameter count matches its {{n}} placeholders", () => {
    for (const [name, t] of Object.entries(wa.WA_TEMPLATES)) {
      const placeholders = new Set(t.body.match(/\{\{\d+\}\}/g));
      expect(placeholders.size, name).toBe(t.params.length);
    }
  });

  it("accepts only webhook bodies signed with the app secret", () => {
    const body = JSON.stringify({ entry: [] });
    const good = `sha256=${createHmac("sha256", "app-secret").update(body).digest("hex")}`;
    expect(wa.verifyWhatsappSignature(body, good, "app-secret")).toBe(true);
    expect(wa.verifyWhatsappSignature(body, good, "other-secret")).toBe(false);
    expect(wa.verifyWhatsappSignature(`${body} `, good, "app-secret")).toBe(false);
    expect(wa.verifyWhatsappSignature(body, null, "app-secret")).toBe(false);
    expect(wa.verifyWhatsappSignature(body, good, "")).toBe(false);
  });
});
