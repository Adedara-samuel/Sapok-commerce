"use server";

import type { z } from "zod";
import type { BillingInterval, ProductStatus } from "@prisma/client";
import type { ProductInput } from "@/server/catalog/products";
import type { brandInput, categoryInput, collectionInput } from "@/server/catalog/taxonomy";
import type { methodInput, riderInput, zoneInput } from "@/server/delivery/service";
import type { couponInput } from "@/server/discounts/service";
import type { inviteInput, roleInput } from "@/server/staff/service";
import type { paymentConfigInput, policiesInput, storeSettingsInput } from "@/server/store/settings";
import type { refundInput, transitionInput } from "@/server/orders/service";
import { Errors } from "@/server/errors";
import { enforceRateLimit } from "@/server/rate-limit";
import { signUpload } from "@/server/media/cloudinary";
import { currentDemoPass } from "@/server/marketing/demo-pass";
import { demoAction, getDemoState, logActivity, token, type DemoState } from "@/server/demo/state";
import { demoTransition, logStock } from "@/server/demo/commerce";
import { DEMO_IDENTITIES, type DemoProduct, type DemoVariant } from "@/server/demo/fixtures";
import {
  demoBrandInput,
  demoCategoryInput,
  demoCollectionInput,
  demoCouponInput,
  demoInviteInput,
  demoMethodInput,
  demoPaymentInput,
  demoPoliciesInput,
  demoProductInput,
  demoRefundInput,
  demoRiderInput,
  demoRoleInput,
  demoSettingsInput,
  demoTransitionInput,
  demoZoneInput,
} from "@/server/demo/inputs";
import { slugify } from "@/lib/slug";
import { themeConfigSchema, type ThemeConfig } from "@/lib/themes/schema";
import { TEMPLATE_BY_KEY } from "@/lib/themes/templates";
import { formatMoney } from "@/lib/money";

/**
 * The live demo's version of every vendor-dashboard action. Same names and
 * inputs as the real ones (src/app/vendor/actions.ts), but they change only the
 * visitor's private sandbox: never the database, never Paystack, never email.
 */

const who = DEMO_IDENTITIES.vendor.name;
const clone = <T,>(v: T): T => structuredClone(v);

async function owner() {
  if (!(await currentDemoPass()).active) throw Errors.forbidden("Unlock the live demo first");
  const s = await getDemoState();
  if (!s) throw Errors.notFound("Demo session expired. Reload to start again.");
  if (s.role !== "vendor") throw Errors.forbidden("Enter the demo as the store owner");
  return s;
}

const run = <T,>(fn: (s: DemoState) => T | Promise<T>, msg?: string) => demoAction(async () => fn(await owner()), msg);

function findVariant(s: DemoState, variantId: string) {
  for (const p of s.products) {
    const v = p.variants.find((x) => x.id === variantId);
    if (v) return { p, v };
  }
  return null;
}

const uniqueSlug = (s: DemoState, base: string, selfId?: string) => {
  const root = slugify(base) || "product";
  let slug = root;
  for (let i = 2; s.products.some((p) => p.slug === slug && p.id !== selfId); i++) slug = `${root}-${i}`;
  return slug;
};

/* ── Products ─────────────────────────────────────────────────────────── */

export async function saveProductAction(id: string | null, raw: ProductInput) {
  return run((s) => {
    const p = demoProductInput.parse(raw);
    const existing = id ? s.products.find((x) => x.id === id) : null;
    if (id && !existing) throw Errors.notFound("Product");
    if (p.categoryId && !s.categories.some((c) => c.id === p.categoryId)) throw Errors.validation("Invalid category");
    const brand = p.brandId ? s.brands.find((b) => b.id === p.brandId) : null;
    const productId = existing?.id ?? `p-${token(6)}`;
    const variants: DemoVariant[] = p.variants.map((v, i) => {
      const old = v.id ? existing?.variants.find((x) => x.id === v.id) : undefined;
      const onHand = old ? old.onHand : (v.initialStock ?? 0);
      return {
        id: old?.id ?? `${productId}-v${token(4)}`,
        title: v.title,
        optionValues: v.optionValues ?? {},
        priceMinor: v.priceMinor,
        compareAtMinor: v.compareAtMinor ?? null,
        costMinor: v.costMinor ?? null,
        sku: v.sku || `${slugify(p.name).slice(0, 8).toUpperCase()}-${i + 1}`,
        onHand,
        reserved: old?.reserved ?? 0,
        lowStockThreshold: v.lowStockThreshold,
        trackInventory: v.trackInventory,
        allowBackorder: v.allowBackorder,
      };
    });
    const next: DemoProduct = {
      id: productId,
      slug: uniqueSlug(s, p.slug || p.name, existing?.id),
      name: p.name,
      status: p.status,
      categoryId: p.categoryId ?? "",
      brand: brand?.name ?? null,
      shortDescription: p.shortDescription ?? "",
      description: p.description ?? "",
      images: p.images.map((i) => i.url),
      options: p.options,
      variants,
      specifications: p.specifications,
      tags: p.tags,
      isFeatured: p.isFeatured,
      createdDaysAgo: existing?.createdDaysAgo ?? 0,
      sold: existing?.sold ?? 0,
      type: p.type,
      seoTitle: p.seoTitle ?? "",
      seoDescription: p.seoDescription ?? "",
      collectionIds: p.collectionIds.filter((c) => s.collections.some((x) => x.id === c)),
      updatedAt: new Date().toISOString(),
    };
    if (existing) Object.assign(existing, next);
    else {
      s.products.unshift(next);
      for (const v of variants) if (v.onHand > 0) logStock(s, next, v, "INITIAL", v.onHand, "Opening stock");
    }
    logActivity(s, who, existing ? "product.updated" : "product.created", p.name);
    return { id: productId };
  }, "Product saved");
}

export async function bulkProductsAction(ids: string[], op: { kind: "status"; status: ProductStatus } | { kind: "featured"; value: boolean } | { kind: "price"; bps: number } | { kind: "delete" }) {
  return run((s) => {
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 500) throw Errors.validation("Select between 1 and 500 products");
    const set = new Set(ids);
    const list = s.products.filter((p) => set.has(p.id));
    if (op.kind === "delete") s.products = s.products.filter((p) => !set.has(p.id));
    for (const p of list) {
      if (op.kind === "status") p.status = op.status as DemoProduct["status"];
      if (op.kind === "featured") p.isFeatured = op.value;
      if (op.kind === "price") {
        if (op.bps < -9000 || op.bps > 50000) throw Errors.validation("Choose a change between -90% and +500%");
        for (const v of p.variants) v.priceMinor = Math.max(100, Math.round((v.priceMinor * (10_000 + op.bps)) / 10_000 / 100) * 100);
      }
      p.updatedAt = new Date().toISOString();
    }
    logActivity(s, who, "products.bulk", `${op.kind} · ${list.length} products`);
    return list.length;
  }, "Products updated");
}

export async function importProductsAction(rows: Record<string, string>[]) {
  return run((s) => {
    if (!Array.isArray(rows) || rows.length === 0) throw Errors.validation("The file has no rows");
    if (rows.length > 200) throw Errors.validation("Import at most 200 rows in the demo");
    return rows.map((r, i) => {
      const name = (r.name ?? "").trim();
      const price = Math.round(Number(r.price) * 100);
      if (name.length < 2) return { row: i + 2, ok: false, message: "Missing product name" };
      if (!Number.isFinite(price) || price <= 0) return { row: i + 2, ok: false, message: "Missing or invalid price" };
      const cat = s.categories.find((c) => c.name.toLowerCase() === (r.category ?? "").trim().toLowerCase());
      const id = `p-${token(6)}`;
      const compare = Math.round(Number(r.compare_at_price) * 100);
      const stock = Math.max(0, Math.floor(Number(r.stock) || 0));
      const product: DemoProduct = {
        id,
        slug: uniqueSlug(s, name),
        name,
        status: (r.status ?? "").trim().toLowerCase() === "active" ? "ACTIVE" : "DRAFT",
        categoryId: cat?.id ?? "",
        brand: null,
        shortDescription: "",
        description: (r.description ?? "").trim(),
        images: /^https:\/\/\S+$/.test((r.image_url ?? "").trim()) ? [r.image_url.trim()] : [],
        options: [],
        variants: [{ id: `${id}-v1`, title: "Default", optionValues: {}, priceMinor: price, compareAtMinor: compare > price ? compare : null, costMinor: null, sku: (r.sku ?? "").trim() || `IMP-${token(3).toUpperCase()}`, onHand: stock, reserved: 0, lowStockThreshold: 5, trackInventory: true, allowBackorder: false }],
        specifications: [],
        tags: [],
        isFeatured: false,
        createdDaysAgo: 0,
        sold: 0,
        type: "PHYSICAL",
        collectionIds: [],
        updatedAt: new Date().toISOString(),
      };
      s.products.unshift(product);
      return { row: i + 2, ok: true, message: `Imported ${name}` };
    });
  });
}

/** Real image uploads, into a separate demo folder in Cloudinary (never the database), limited per visitor. */
export async function signUploadAction(area: "products" | "store" | "proof") {
  return demoAction(async () => {
    const s = await owner();
    await enforceRateLimit(`demo-upload:${s.id}`, 40, 60 * 60);
    return signUpload({ demoSession: s.id, area: area === "products" ? "products" : "store" });
  });
}

/* ── Categories, brands, collections ─────────────────────────────────── */

export async function saveCategoryAction(id: string | null, raw: z.input<typeof categoryInput>) {
  return run((s) => {
    const c = demoCategoryInput.parse(raw);
    if (s.categories.some((x) => x.name.toLowerCase() === c.name.toLowerCase() && x.id !== id)) throw Errors.conflict("A category with this name already exists");
    const parentId = c.parentId || null;
    if (id && parentId === id) throw Errors.validation("A category cannot be placed inside itself");
    const data = { name: c.name, parentId, description: c.description || null, imageUrl: c.imageUrl || "", sortOrder: c.sortOrder, isActive: c.isActive };
    if (id) {
      const x = s.categories.find((v) => v.id === id);
      if (!x) throw Errors.notFound("Category");
      Object.assign(x, data);
    } else {
      let slug = slugify(c.name) || "category";
      while (s.categories.some((x) => x.slug === slug)) slug = `${slug}-${token(2).toLowerCase()}`;
      s.categories.push({ id: `cat-${token(5)}`, slug, ...data });
    }
  }, "Category saved");
}
export async function deleteCategoryAction(id: string) {
  return run((s) => {
    s.categories = s.categories.filter((c) => c.id !== id).map((c) => (c.parentId === id ? { ...c, parentId: null } : c));
    for (const p of s.products) if (p.categoryId === id) p.categoryId = "";
  }, "Category deleted");
}
export async function saveBrandAction(id: string | null, raw: z.input<typeof brandInput>) {
  return run((s) => {
    const b = demoBrandInput.parse(raw);
    if (s.brands.some((x) => x.name.toLowerCase() === b.name.toLowerCase() && x.id !== id)) throw Errors.conflict("A brand with this name already exists");
    if (id) {
      const x = s.brands.find((v) => v.id === id);
      if (!x) throw Errors.notFound("Brand");
      for (const p of s.products) if (p.brand === x.name) p.brand = b.name;
      Object.assign(x, { name: b.name, logoUrl: b.logoUrl || null });
    } else s.brands.push({ id: `brand-${token(5)}`, name: b.name, slug: slugify(b.name) || `brand-${token(3)}`, logoUrl: b.logoUrl || null });
  }, "Brand saved");
}
export async function deleteBrandAction(id: string) {
  return run((s) => {
    const b = s.brands.find((x) => x.id === id);
    if (!b) throw Errors.notFound("Brand");
    s.brands = s.brands.filter((x) => x.id !== id);
    for (const p of s.products) if (p.brand === b.name) p.brand = null;
  }, "Brand deleted");
}
export async function saveCollectionAction(id: string | null, raw: z.input<typeof collectionInput>) {
  return run((s) => {
    const c = demoCollectionInput.parse(raw);
    const data = { name: c.name, description: c.description || null, imageUrl: c.imageUrl || null, isActive: c.isActive };
    if (id) {
      const x = s.collections.find((v) => v.id === id);
      if (!x) throw Errors.notFound("Collection");
      Object.assign(x, data);
    } else s.collections.push({ id: `col-${token(5)}`, ...data });
  }, "Collection saved");
}
export async function deleteCollectionAction(id: string) {
  return run((s) => {
    s.collections = s.collections.filter((c) => c.id !== id);
    for (const p of s.products) p.collectionIds = (p.collectionIds ?? []).filter((c) => c !== id);
  }, "Collection deleted");
}

/* ── Inventory ────────────────────────────────────────────────────────── */

export async function adjustStockAction(input: { variantId: string; mode: "set" | "delta"; quantity: number; type?: "ADJUSTMENT" | "RESTOCK" | "DAMAGE"; reason: string }) {
  return run((s) => {
    const f = findVariant(s, String(input.variantId));
    if (!f) throw Errors.notFound("Item");
    const q = Math.trunc(Number(input.quantity));
    if (!Number.isFinite(q)) throw Errors.validation("Enter a quantity");
    const type = input.type ?? "ADJUSTMENT";
    const next = input.mode === "set" ? q : f.v.onHand + (type === "DAMAGE" ? -Math.abs(q) : q);
    if (next < 0) throw Errors.validation("Stock can't go below zero");
    if (next < f.v.reserved) throw Errors.validation(`${f.v.reserved} units are held for customers who are still paying`);
    const change = next - f.v.onHand;
    f.v.onHand = next;
    logStock(s, f.p, f.v, input.mode === "set" ? "ADJUSTMENT" : type, change, input.reason?.trim() || null);
    logActivity(s, who, "inventory.adjusted", `${f.p.name}: ${change > 0 ? "+" : ""}${change}`);
  }, "Stock updated");
}

/* ── Orders ───────────────────────────────────────────────────────────── */

export async function transitionOrderAction(raw: z.input<typeof transitionInput>) {
  return run((s) => {
    const i = demoTransitionInput.parse(raw);
    demoTransition(s, i.orderId, i.to, i.note || null, who, { riderId: i.riderId || null, carrier: i.carrier, trackingRef: i.trackingRef, receivedBy: i.receivedBy, restock: i.restock });
  }, "Order updated");
}

export async function refundOrderAction(raw: z.input<typeof refundInput>) {
  return run((s) => {
    const i = demoRefundInput.parse(raw);
    const o = s.orders.find((x) => x.id === i.orderId);
    if (!o) throw Errors.notFound("Order");
    if (!o.paid) throw Errors.conflict("Only paid orders can be refunded");
    const refunded = (o.refunds ?? []).filter((r) => r.status !== "FAILED").reduce((t, r) => t + r.amountMinor, 0);
    if (i.amountMinor > o.totalMinor - refunded) throw Errors.validation(`You can refund at most ${formatMoney(o.totalMinor - refunded, "NGN")}`);
    o.refunds = [...(o.refunds ?? []), { id: `rf-${token(5)}`, amountMinor: i.amountMinor, reason: `${i.reason}${i.method === "gateway" ? " (simulated Paystack refund)" : " (recorded manually)"}`, status: "SUCCESS", at: new Date().toISOString() }];
    if (i.restock) {
      for (const it of o.items) {
        const f = findVariant(s, it.variantId);
        if (f) {
          f.v.onHand += it.quantity;
          logStock(s, f.p, f.v, "RETURN", it.quantity, `${o.orderNumber} refund`);
        }
      }
    }
    logActivity(s, who, "order.refunded", `${o.orderNumber}: ${formatMoney(i.amountMinor, "NGN")}`);
  }, "Refund recorded");
}

/* ── Customers ────────────────────────────────────────────────────────── */

export async function setCustomerBlockedAction(customerId: string, blocked: boolean) {
  return run((s) => {
    const c = s.customers.find((x) => x.id === customerId);
    if (!c) throw Errors.notFound("Customer");
    c.blocked = Boolean(blocked);
  }, blocked ? "Customer blocked from checkout" : "Customer unblocked");
}
export async function setCustomerNoteAction(customerId: string, note: string) {
  return run((s) => {
    const c = s.customers.find((x) => x.id === customerId);
    if (!c) throw Errors.notFound("Customer");
    c.notes = String(note ?? "").slice(0, 2000);
  }, "Note saved");
}

/* ── Reviews ──────────────────────────────────────────────────────────── */

export async function setReviewStatusAction(reviewId: string, status: "PUBLISHED" | "HIDDEN") {
  return run((s) => {
    const r = s.reviews.find((x) => x.id === reviewId);
    if (!r) throw Errors.notFound("Review");
    r.hidden = status === "HIDDEN";
  }, status === "HIDDEN" ? "Review hidden from your store" : "Review is visible again");
}
export async function replyToReviewAction(reviewId: string, reply: string) {
  const text = String(reply ?? "").trim().slice(0, 1000);
  return run((s) => {
    const r = s.reviews.find((x) => x.id === reviewId);
    if (!r) throw Errors.notFound("Review");
    r.vendorReply = text || null;
  }, text ? "Reply posted" : "Reply removed");
}

/* ── Delivery ─────────────────────────────────────────────────────────── */

export async function saveZoneAction(id: string | null, raw: z.input<typeof zoneInput>) {
  return run((s) => {
    const v = demoZoneInput.parse(raw);
    const data = { ...v, freeOverMinor: v.freeOverMinor ?? null };
    if (id) {
      const z = s.zones.find((x) => x.id === id);
      if (!z) throw Errors.notFound("Zone");
      Object.assign(z, data);
    } else s.zones.push({ id: `z-${token(5)}`, ...data });
  }, "Delivery zone saved");
}
export async function deleteZoneAction(id: string) {
  return run((s) => void (s.zones = s.zones.filter((z) => z.id !== id)), "Delivery zone deleted");
}
export async function saveMethodAction(id: string | null, raw: z.input<typeof methodInput>) {
  return run((s) => {
    const v = demoMethodInput.parse(raw);
    const data = { name: v.name, type: v.type, description: v.description || null, surchargeMinor: v.surchargeMinor, pickupAddress: v.pickupAddress || null, instructions: v.instructions || null, isActive: v.isActive, sortOrder: v.sortOrder };
    if (id) {
      const m = s.methods.find((x) => x.id === id);
      if (!m) throw Errors.notFound("Delivery method");
      Object.assign(m, data);
    } else s.methods.push({ id: `m-${token(5)}`, ...data });
  }, "Delivery method saved");
}
export async function deleteMethodAction(id: string) {
  return run((s) => void (s.methods = s.methods.filter((m) => m.id !== id)), "Delivery method deleted");
}
export async function saveRiderAction(id: string | null, raw: z.input<typeof riderInput>) {
  return run((s) => {
    const v = demoRiderInput.parse(raw);
    const data = { name: v.name, phone: v.phone, vehicle: v.vehicle || null, isActive: v.isActive };
    if (id) {
      const r = s.riders.find((x) => x.id === id);
      if (!r) throw Errors.notFound("Rider");
      Object.assign(r, data);
    } else s.riders.push({ id: `r-${token(5)}`, ...data });
  }, "Rider saved");
}

/* ── Discounts ────────────────────────────────────────────────────────── */

export async function saveCouponAction(id: string | null, raw: z.input<typeof couponInput>) {
  return run((s) => {
    const c = demoCouponInput.parse(raw);
    if (s.coupons.some((x) => x.code === c.code && x.id !== id)) throw Errors.validation("This code is already in use", { fields: { code: "Already in use" } });
    const data = { code: c.code, description: c.description ?? "", type: c.type, scope: c.scope, value: c.type === "FREE_SHIPPING" ? 0 : c.value, minSubtotalMinor: c.minSubtotalMinor, maxDiscountMinor: c.maxDiscountMinor ?? null, startsAt: c.startsAt?.toISOString() ?? null, endsAt: c.endsAt?.toISOString() ?? null, usageLimit: c.usageLimit ?? null, perCustomerLimit: c.perCustomerLimit ?? null, productIds: c.scope === "PRODUCTS" ? c.productIds : [], categoryIds: c.scope === "CATEGORIES" ? c.categoryIds : [], isActive: c.isActive };
    if (id) {
      const x = s.coupons.find((v) => v.id === id);
      if (!x) throw Errors.notFound("Discount");
      Object.assign(x, data);
    } else s.coupons.unshift({ id: `cp-${token(5)}`, usedCount: 0, ...data });
    logActivity(s, who, "coupon.saved", c.code);
  }, "Discount saved");
}
export async function deleteCouponAction(id: string) {
  return run((s) => {
    const c = s.coupons.find((x) => x.id === id);
    s.coupons = s.coupons.filter((x) => x.id !== id);
    if (c && s.cart.couponCode === c.code) s.cart.couponCode = null;
  }, "Discount deleted");
}

/* ── Staff ────────────────────────────────────────────────────────────── */

const STAFF_LIMIT = 5; // the demo store is on the Business plan

export async function inviteStaffAction(raw: z.input<typeof inviteInput>) {
  return run((s) => {
    const i = demoInviteInput.parse(raw);
    if (s.staff.filter((u) => !u.isOwner && u.status !== "DISABLED").length >= STAFF_LIMIT) throw Errors.conflict("You've used all your staff seats");
    const role = s.roles.find((r) => r.id === i.roleId);
    if (!role) throw Errors.validation("Choose a role");
    if (role.key === "owner") throw Errors.validation("There can only be one store owner");
    if (s.staff.some((u) => u.email === i.email)) throw Errors.validation("This email already has a Oja vendor account", { fields: { email: "Already in use" } });
    s.staff.push({ id: `u-${token(5)}`, name: i.name, email: i.email, isOwner: false, status: "INVITED", roleId: role.id, lastLoginAt: null });
    logActivity(s, who, "staff.invited", `${i.name} as ${role.name}`);
    // No email leaves the demo; a real store emails a one-time link (or shows it here if email isn't set up).
    return { delivered: true as boolean, url: "" };
  });
}
export async function updateStaffAction(userId: string, input: { roleId?: string; status?: "ACTIVE" | "DISABLED" }) {
  return run((s) => {
    const u = s.staff.find((x) => x.id === userId);
    if (!u || u.isOwner) throw Errors.notFound("Team member");
    if (input.roleId) {
      const role = s.roles.find((r) => r.id === input.roleId);
      if (!role || role.key === "owner") throw Errors.validation("Choose a role");
      u.roleId = role.id;
    }
    if (input.status === "DISABLED" || input.status === "ACTIVE") u.status = input.status === "ACTIVE" && u.status === "INVITED" ? "INVITED" : input.status;
  }, "Team member updated");
}
export async function removeStaffAction(userId: string) {
  return run((s) => {
    const u = s.staff.find((x) => x.id === userId);
    if (!u || u.isOwner) throw Errors.notFound("Team member");
    s.staff = s.staff.filter((x) => x.id !== userId);
  }, "Team member removed");
}
export async function saveRoleAction(_id: string | null, raw: z.input<typeof roleInput>) {
  return run(() => {
    demoRoleInput.parse(raw);
    void _id;
    // Same rule as a real Business-plan store: custom roles need granular permissions (Enterprise).
    throw Errors.forbidden("Custom roles are available on the Enterprise plan. The demo store is on Business.");
  });
}

/* ── Store settings & payments ───────────────────────────────────────── */

export async function saveStoreSettingsAction(raw: z.input<typeof storeSettingsInput>) {
  return run((s) => {
    const v = demoSettingsInput.parse(raw);
    Object.assign(s.settings, {
      name: v.name,
      tagline: v.tagline ?? "",
      description: v.description ?? "",
      logoUrl: v.logoUrl ?? "",
      faviconUrl: v.faviconUrl ?? "",
      bannerUrl: v.bannerUrl ?? "",
      contactEmail: v.contactEmail ?? "",
      contactPhone: v.contactPhone ?? "",
      whatsapp: v.whatsapp ?? "",
      address: v.address ?? "",
      city: v.city ?? "",
      state: v.state ?? "",
      socialLinks: { instagram: v.socialLinks.instagram ?? "", facebook: v.socialLinks.facebook ?? "", x: v.socialLinks.x ?? "", tiktok: v.socialLinks.tiktok ?? "", youtube: v.socialLinks.youtube ?? "" },
      businessHours: v.businessHours,
      currency: "NGN",
      timezone: v.timezone,
      seoTitle: v.seoTitle ?? "",
      seoDescription: v.seoDescription ?? "",
      taxRateBps: v.taxRateBps,
      taxInclusive: v.taxInclusive,
    });
    logActivity(s, who, "store.settings_saved", v.name);
  }, "Store settings saved");
}
export async function savePoliciesAction(raw: z.input<typeof policiesInput>) {
  return run((s) => {
    const v = demoPoliciesInput.parse(raw);
    s.settings.policies = { about: v.about ?? "", privacy: v.privacy ?? "", terms: v.terms ?? "", shipping: v.shipping ?? "", returns: v.returns ?? "", faq: v.faq };
  }, "Policies saved");
}
export async function setStoreOnlineAction(isOnline: boolean, message?: string) {
  return run((s) => {
    s.settings.isOnline = Boolean(isOnline);
    s.storeOnline = s.settings.isOnline;
    if (message != null) s.settings.offlineMessage = String(message).slice(0, 240);
  }, isOnline ? "Your store is online" : "Your store is offline");
}
export async function savePaymentConfigAction(raw: z.input<typeof paymentConfigInput>) {
  return run((s) => {
    const v = demoPaymentInput.parse(raw);
    if (v.secretKey && !/^sk_(test|live)_/.test(v.secretKey)) throw Errors.validation("Secret keys start with sk_test_ or sk_live_", { fields: { secretKey: "Check the key" } });
    const mode = v.publicKey.startsWith("pk_live_") ? "live" : "test";
    if (v.secretKey && !v.secretKey.startsWith(`sk_${mode}_`)) throw Errors.validation("Public and secret keys must both be test or both be live keys");
    // Nothing is checked with Paystack and no key is kept: the demo stores only that keys were "added".
    s.payment = { publicKey: `pk_${mode}_demo`, last4: v.secretKey || s.payment.last4 ? "demo" : null, isEnabled: v.isEnabled, verifiedAt: v.secretKey ? new Date().toISOString() : s.payment.verifiedAt };
  }, "Paystack connected (demo: keys aren't checked or saved)");
}
export async function setWhatsappUpdatesAction(_enabled: boolean): Promise<import("@/server/http").ActionResult<void>> {
  void _enabled;
  return { ok: false, error: "WhatsApp order updates are coming soon" };
}

/* ── Store design ─────────────────────────────────────────────────────── */

function publish(s: DemoState, config: ThemeConfig) {
  s.theme = clone(config);
  s.design.draft = clone(config);
  const version = (s.design.versions[0]?.version ?? 0) + 1;
  s.design.versions.unshift({ id: `tv-${token(5)}`, version, createdAt: new Date().toISOString(), config: clone(config) });
  s.design.versions.length = Math.min(s.design.versions.length, 15);
}

export async function applyTemplateAction(templateKey: string, keepCustomizations = false) {
  return run((s) => {
    const tpl = TEMPLATE_BY_KEY.get(templateKey);
    if (!tpl) throw Errors.validation("Unknown template");
    s.design.saved[s.design.templateKey] = clone(s.design.draft);
    const config = keepCustomizations && s.design.saved[templateKey] ? s.design.saved[templateKey] : clone(tpl.config);
    s.design.templateKey = templateKey;
    publish(s, config);
    logActivity(s, who, "theme.applied", tpl.name);
  }, "Template applied to your live store");
}
export async function saveDraftAction(_themeId: string, config: unknown) {
  return run((s) => {
    void _themeId;
    s.design.draft = themeConfigSchema.parse(config);
  });
}
export async function publishDraftAction(_themeId: string) {
  return run((s) => {
    void _themeId;
    publish(s, themeConfigSchema.parse(s.design.draft));
    logActivity(s, who, "theme.published", `Version ${s.design.versions[0].version}`);
  }, "Published to your live store");
}
export async function discardDraftAction(_themeId: string) {
  return run((s) => {
    void _themeId;
    s.design.draft = clone(s.theme);
  }, "Draft discarded");
}
export async function restoreVersionAction(versionId: string) {
  return run((s) => {
    const v = s.design.versions.find((x) => x.id === versionId);
    if (!v) throw Errors.notFound("Version");
    s.design.draft = clone(v.config);
  }, "Version restored to your draft. Publish to make it live.");
}

/* ── Billing ──────────────────────────────────────────────────────────── */

export async function startCheckoutAction(_planId: string, _interval: BillingInterval): Promise<import("@/server/http").ActionResult<{ authorizationUrl: string }>> {
  void _planId;
  void _interval;
  return { ok: false, error: "In the demo, plans are shown but not bought. In your real store this opens Paystack's secure checkout." };
}

/* ── Support ──────────────────────────────────────────────────────────── */

export async function openTicketAction(input: { subject: string; body: string }) {
  return run((s) => {
    const subject = String(input.subject ?? "").trim();
    const body = String(input.body ?? "").trim();
    if (subject.length < 3) throw Errors.validation("Add a subject", { fields: { subject: "Required" } });
    if (body.length < 5) throw Errors.validation("Describe what you need help with", { fields: { body: "Required" } });
    const now = new Date().toISOString();
    const id = `t-${token(5)}`;
    s.tickets.unshift({
      id,
      subject: subject.slice(0, 160),
      status: "PENDING",
      updatedAt: now,
      messages: [
        { id: `tm-${token(5)}`, authorType: "vendor_user", authorName: who, body: body.slice(0, 5000), createdAt: now },
        { id: `tm-${token(5)}`, authorType: "platform_user", authorName: "Oja support (demo)", body: "Thanks for your message! This is the demo, so no one is reading it. In your real store, SAPOK's support team replies here, usually within one business day.", createdAt: now },
      ],
    });
    return { id };
  }, "Request sent to SAPOK support");
}
export async function replyTicketAction(ticketId: string, body: string) {
  return run((s) => {
    const t = s.tickets.find((x) => x.id === ticketId);
    if (!t) throw Errors.notFound("Request");
    if (t.status === "CLOSED") throw Errors.conflict("This request is closed");
    const text = String(body ?? "").trim();
    if (text.length < 1) throw Errors.validation("Write a reply");
    const now = new Date().toISOString();
    t.messages.push({ id: `tm-${token(5)}`, authorType: "vendor_user", authorName: who, body: text.slice(0, 5000), createdAt: now });
    t.status = "OPEN";
    t.updatedAt = now;
  }, "Reply sent");
}
export async function closeTicketAction(ticketId: string) {
  return run((s) => {
    const t = s.tickets.find((x) => x.id === ticketId);
    if (!t) throw Errors.notFound("Request");
    t.status = "CLOSED";
    t.updatedAt = new Date().toISOString();
  }, "Ticket closed");
}
