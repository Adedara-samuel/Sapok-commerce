"use server";

import { z } from "zod";
import { runAction } from "@/server/http";
import { Errors } from "@/server/errors";
import { currentDemoPass } from "@/server/marketing/demo-pass";
import { getDemoState, logActivity } from "@/server/demo/state";
import { demoTransition } from "@/server/demo/commerce";
import { DEMO_IDENTITIES } from "@/server/demo/fixtures";
import { TEMPLATE_BY_KEY } from "@/lib/themes/templates";
import type { OrderStatusKey } from "@/lib/order-status";

/** Demo store-owner actions on the in-memory sandbox (never the database). */
async function owner() {
  if (!(await currentDemoPass()).active) throw Errors.forbidden("Unlock the live demo first");
  const s = await getDemoState();
  if (!s) throw Errors.notFound("Demo session expired. Reload to start again.");
  if (s.role !== "vendor") throw Errors.forbidden("Enter the demo as the store owner");
  return s;
}
const who = DEMO_IDENTITIES.vendor.name;

export async function demoTransitionAction(input: { orderId: string; to: OrderStatusKey; note?: string }) {
  return runAction(async () => {
    const s = await owner();
    demoTransition(s, String(input.orderId), input.to, input.note?.trim() || null, who);
  }, "Order updated");
}

const productPatch = z.object({
  status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]).optional(),
  isFeatured: z.boolean().optional(),
  variants: z.array(z.object({ id: z.string(), priceMinor: z.number().int().min(100).max(100_000_000), onHand: z.number().int().min(0).max(100_000) })).max(50).optional(),
});

export async function demoUpdateProductAction(productId: string, raw: z.input<typeof productPatch>) {
  return runAction(async () => {
    const s = await owner();
    const p = s.products.find((x) => x.id === productId);
    if (!p) throw Errors.notFound("Product");
    const patch = productPatch.parse(raw);
    if (patch.status) p.status = patch.status;
    if (patch.isFeatured != null) p.isFeatured = patch.isFeatured;
    for (const v of patch.variants ?? []) {
      const tv = p.variants.find((x) => x.id === v.id);
      if (!tv) continue;
      if (v.onHand < tv.reserved) throw Errors.validation(`${tv.reserved} units of ${tv.title} are held for an unpaid order`);
      tv.priceMinor = v.priceMinor;
      tv.onHand = v.onHand;
    }
    logActivity(s, who, "product.updated", p.name);
  }, "Product saved");
}

export async function demoApplyTemplateAction(key: string) {
  return runAction(async () => {
    const s = await owner();
    const tpl = TEMPLATE_BY_KEY.get(key);
    if (!tpl) throw Errors.validation("Unknown template");
    const hero = s.theme.sections.find((x) => x.type === "hero");
    s.theme = {
      ...tpl.config,
      // keep the demo store's own hero copy so the switch shows design, not content, changing
      sections: tpl.config.sections.map((x) => (x.type === "hero" && hero && hero.type === "hero" ? { ...x, eyebrow: hero.eyebrow, heading: hero.heading, subheading: hero.subheading } : x)),
    };
    logActivity(s, who, "theme.applied", tpl.name);
  }, "Template applied. Open the storefront to see it.");
}
