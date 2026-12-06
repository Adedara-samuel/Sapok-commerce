import "server-only";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "../db";
import { Errors } from "../errors";
import { audit, type Actor } from "../audit";
import { requireFeature } from "../entitlements/service";
import { MAX_MINOR } from "@/lib/money";

export const couponInput = z
  .object({
    code: z.string().trim().toUpperCase().min(3, "At least 3 characters").max(32).regex(/^[A-Z0-9_-]+$/, "Letters, numbers, - and _ only"),
    description: z.string().trim().max(200).optional().or(z.literal("")),
    type: z.enum(["PERCENTAGE", "FIXED", "FREE_SHIPPING"]),
    scope: z.enum(["ORDER", "PRODUCTS", "CATEGORIES"]).default("ORDER"),
    value: z.number().int().min(0).max(MAX_MINOR),
    minSubtotalMinor: z.number().int().min(0).max(MAX_MINOR).default(0),
    maxDiscountMinor: z.number().int().min(0).max(MAX_MINOR).nullable().optional(),
    startsAt: z.coerce.date().nullable().optional(),
    endsAt: z.coerce.date().nullable().optional(),
    usageLimit: z.number().int().min(1).max(1_000_000).nullable().optional(),
    perCustomerLimit: z.number().int().min(1).max(1000).nullable().optional(),
    productIds: z.array(z.string().uuid()).max(200).default([]),
    categoryIds: z.array(z.string().uuid()).max(100).default([]),
    customerIds: z.array(z.string().uuid()).max(500).default([]),
    isActive: z.boolean().default(true),
  })
  .superRefine((c, ctx) => {
    if (c.type === "PERCENTAGE" && (c.value < 1 || c.value > 10_000)) ctx.addIssue({ code: "custom", path: ["value"], message: "Percentage must be between 0.01% and 100%" });
    if (c.type === "FIXED" && c.value < 1) ctx.addIssue({ code: "custom", path: ["value"], message: "Enter an amount" });
    if (c.startsAt && c.endsAt && c.endsAt <= c.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "End must be after start" });
    if (c.scope === "PRODUCTS" && c.productIds.length === 0) ctx.addIssue({ code: "custom", path: ["productIds"], message: "Choose products" });
    if (c.scope === "CATEGORIES" && c.categoryIds.length === 0) ctx.addIssue({ code: "custom", path: ["categoryIds"], message: "Choose categories" });
  });

export async function saveCoupon(tenantId: string, id: string | null, raw: z.input<typeof couponInput>, actor: Actor) {
  await requireFeature(tenantId, "discounts");
  const c = couponInput.parse(raw);
  // Ownership of every referenced id
  const [p, cat, cust] = await Promise.all([
    c.productIds.length ? db.product.count({ where: { tenantId, id: { in: c.productIds } } }) : 0,
    c.categoryIds.length ? db.category.count({ where: { tenantId, id: { in: c.categoryIds } } }) : 0,
    c.customerIds.length ? db.customerStoreMembership.count({ where: { tenantId, customerId: { in: c.customerIds } } }) : 0,
  ]);
  if (p !== c.productIds.length || cat !== c.categoryIds.length || cust !== c.customerIds.length) throw Errors.validation("Some selected items don't belong to your store");
  const data = { ...c, description: c.description || null, maxDiscountMinor: c.maxDiscountMinor ?? null, startsAt: c.startsAt ?? null, endsAt: c.endsAt ?? null, usageLimit: c.usageLimit ?? null, perCustomerLimit: c.perCustomerLimit ?? null };
  try {
    if (id) {
      const r = await db.coupon.updateMany({ where: { id, tenantId }, data });
      if (!r.count) throw Errors.notFound("Discount");
    } else await db.coupon.create({ data: { ...data, tenantId } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw Errors.validation("This code already exists", { fields: { code: "Already exists" } });
    throw e;
  }
  await audit({ actor, tenantId, action: id ? "discount.updated" : "discount.created", entityType: "Coupon", entityId: id, summary: c.code });
}

export async function deleteCoupon(tenantId: string, id: string, actor: Actor) {
  const r = await db.coupon.deleteMany({ where: { id, tenantId } });
  if (!r.count) throw Errors.notFound("Discount");
  await audit({ actor, tenantId, action: "discount.deleted", entityType: "Coupon", entityId: id });
}

export async function listCoupons(tenantId: string) {
  return db.coupon.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" } });
}
