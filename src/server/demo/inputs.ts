import "server-only";
import { z } from "zod";
import { ALL_PERMISSIONS } from "@/lib/permissions";

/**
 * Input rules for the demo dashboard, matching the real ones (same limits and
 * messages) except that ids are the demo's own short ids, not database UUIDs.
 * Kept here because the real schemas live in modules that use the database.
 */
const MAX = 1_000_000_000_00;
const id = z.string().trim().min(1).max(64);
const opt = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));
const url = z.string().trim().url().max(500).optional().or(z.literal(""));
const money = z.number().int().min(0).max(MAX);

export const demoVariantInput = z.object({
  id: id.optional(),
  title: z.string().trim().min(1).max(120).default("Default"),
  sku: opt(64),
  optionValues: z.record(z.string(), z.string().max(60)).optional(),
  priceMinor: money,
  compareAtMinor: money.nullable().optional(),
  costMinor: money.nullable().optional(),
  trackInventory: z.boolean().default(true),
  allowBackorder: z.boolean().default(false),
  lowStockThreshold: z.number().int().min(0).max(100000).default(5),
  initialStock: z.number().int().min(0).max(1_000_000).optional(),
});

export const demoProductInput = z
  .object({
    name: z.string().trim().min(2, "Enter a product name").max(160),
    slug: opt(160),
    type: z.enum(["PHYSICAL", "DIGITAL", "SERVICE"]).default("PHYSICAL"),
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT"),
    shortDescription: opt(300),
    description: opt(8000),
    specifications: z.array(z.object({ label: z.string().trim().min(1).max(60), value: z.string().trim().min(1).max(300) })).max(40).default([]),
    categoryId: id.nullable().optional(),
    brandId: id.nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
    isFeatured: z.boolean().default(false),
    options: z.array(z.object({ name: z.string().trim().min(1).max(30), values: z.array(z.string().trim().min(1).max(60)).min(1).max(50) })).max(3).default([]),
    variants: z.array(demoVariantInput).min(1, "Add at least one price").max(100),
    images: z.array(z.object({ url: z.string().url().max(500), publicId: z.string().max(200).optional().nullable(), alt: z.string().max(160).optional().nullable() })).max(12).default([]),
    seoTitle: opt(70),
    seoDescription: opt(170),
    collectionIds: z.array(id).max(20).default([]),
  })
  .superRefine((p, ctx) => {
    p.variants.forEach((v, i) => {
      if (v.compareAtMinor != null && v.compareAtMinor > 0 && v.compareAtMinor <= v.priceMinor) ctx.addIssue({ code: "custom", path: ["variants", i, "compareAtMinor"], message: "Compare-at price must be higher than the price" });
    });
    const skus = p.variants.map((v) => v.sku).filter(Boolean);
    if (new Set(skus).size !== skus.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "SKUs must be unique" });
  });

export const demoCategoryInput = z.object({ name: z.string().trim().min(2).max(80), parentId: id.nullable().optional().or(z.literal("")), description: opt(500), imageUrl: url, sortOrder: z.number().int().min(0).max(10000).default(0), isActive: z.boolean().default(true) });
export const demoBrandInput = z.object({ name: z.string().trim().min(1).max(80), logoUrl: url });
export const demoCollectionInput = z.object({ name: z.string().trim().min(2).max(80), description: opt(500), imageUrl: url, isActive: z.boolean().default(true) });

export const demoZoneInput = z
  .object({
    name: z.string().trim().min(2).max(80),
    states: z.array(z.string().trim().min(1).max(40)).min(1, "Choose at least one state"),
    cities: z.array(z.string().trim().min(1).max(60)).max(100).default([]),
    feeMinor: money,
    freeOverMinor: money.nullable().optional(),
    etaMinDays: z.number().int().min(0).max(60).default(1),
    etaMaxDays: z.number().int().min(0).max(90).default(3),
    isActive: z.boolean().default(true),
  })
  .refine((v) => v.etaMaxDays >= v.etaMinDays, { path: ["etaMaxDays"], message: "Must be at least the minimum" });
export const demoMethodInput = z.object({ name: z.string().trim().min(2).max(80), type: z.enum(["DELIVERY", "PICKUP"]), description: opt(200), surchargeMinor: money.default(0), pickupAddress: opt(300), instructions: opt(500), isActive: z.boolean().default(true), sortOrder: z.number().int().min(0).max(1000).default(0) });
export const demoRiderInput = z.object({ name: z.string().trim().min(2).max(80), phone: z.string().trim().min(7).max(20), vehicle: opt(60), isActive: z.boolean().default(true) });

export const demoCouponInput = z
  .object({
    code: z.string().trim().toUpperCase().min(3, "At least 3 characters").max(32).regex(/^[A-Z0-9_-]+$/, "Letters, numbers, - and _ only"),
    description: opt(200),
    type: z.enum(["PERCENTAGE", "FIXED", "FREE_SHIPPING"]),
    scope: z.enum(["ORDER", "PRODUCTS", "CATEGORIES"]).default("ORDER"),
    value: money,
    minSubtotalMinor: money.default(0),
    maxDiscountMinor: money.nullable().optional(),
    startsAt: z.coerce.date().nullable().optional(),
    endsAt: z.coerce.date().nullable().optional(),
    usageLimit: z.number().int().min(1).max(1_000_000).nullable().optional(),
    perCustomerLimit: z.number().int().min(1).max(1000).nullable().optional(),
    productIds: z.array(id).max(200).default([]),
    categoryIds: z.array(id).max(100).default([]),
    isActive: z.boolean().default(true),
  })
  .superRefine((c, ctx) => {
    if (c.type === "PERCENTAGE" && (c.value < 1 || c.value > 10_000)) ctx.addIssue({ code: "custom", path: ["value"], message: "Percentage must be between 0.01% and 100%" });
    if (c.type === "FIXED" && c.value < 1) ctx.addIssue({ code: "custom", path: ["value"], message: "Enter an amount" });
    if (c.startsAt && c.endsAt && c.endsAt <= c.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "End must be after start" });
    if (c.scope === "PRODUCTS" && c.productIds.length === 0) ctx.addIssue({ code: "custom", path: ["productIds"], message: "Choose products" });
    if (c.scope === "CATEGORIES" && c.categoryIds.length === 0) ctx.addIssue({ code: "custom", path: ["categoryIds"], message: "Choose categories" });
  });

export const demoTransitionInput = z.object({
  orderId: id,
  to: z.enum(["CONFIRMED", "PROCESSING", "PACKAGED", "READY_FOR_PICKUP", "DISPATCHED", "IN_TRANSIT", "DELIVERED", "CANCELLED", "REJECTED", "RETURNED"]),
  note: opt(500),
  riderId: id.optional().nullable().or(z.literal("")),
  carrier: opt(80),
  trackingRef: opt(80),
  receivedBy: opt(120),
  restock: z.boolean().default(true),
});
export const demoRefundInput = z.object({ orderId: id, amountMinor: z.number().int().positive(), reason: z.string().trim().min(3, "Give a reason").max(300), restock: z.boolean().default(false), method: z.enum(["gateway", "manual"]).default("gateway") });

export const demoInviteInput = z.object({ name: z.string().trim().min(2).max(120), email: z.string().trim().toLowerCase().email(), roleId: id });
export const demoRoleInput = z.object({ name: z.string().trim().min(2).max(60), permissions: z.array(z.enum(ALL_PERMISSIONS as [string, ...string[]])).min(1, "Choose at least one permission") });

const social = z.string().trim().max(200).optional().or(z.literal(""));
export const demoSettingsInput = z.object({
  name: z.string().trim().min(2).max(120),
  tagline: opt(160),
  description: opt(2000),
  logoUrl: url,
  faviconUrl: url,
  bannerUrl: url,
  contactEmail: z.string().trim().email().optional().or(z.literal("")),
  contactPhone: opt(30),
  whatsapp: opt(30),
  address: opt(300),
  city: opt(80),
  state: opt(40),
  socialLinks: z.object({ instagram: social, facebook: social, x: social, tiktok: social, youtube: social }).default({}),
  businessHours: z.array(z.object({ day: z.string(), open: z.string().max(5), close: z.string().max(5), closed: z.boolean() })).max(7).default([]),
  currency: z.string().length(3),
  timezone: z.string().min(3).max(60),
  seoTitle: opt(70),
  seoDescription: opt(170),
  taxRateBps: z.number().int().min(0).max(5000).default(0),
  taxInclusive: z.boolean().default(false),
});
export const demoPoliciesInput = z.object({ about: opt(5000), privacy: opt(20000), terms: opt(20000), shipping: opt(5000), returns: opt(5000), faq: z.array(z.object({ q: z.string().trim().min(1).max(200), a: z.string().trim().min(1).max(2000) })).max(30).default([]) });
export const demoPaymentInput = z.object({
  publicKey: z.string().trim().regex(/^pk_(test|live)_/, "Public keys start with pk_test_ or pk_live_"),
  secretKey: z.string().trim().optional().or(z.literal("")),
  isEnabled: z.boolean().default(true),
});
