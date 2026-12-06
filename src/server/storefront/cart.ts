import "server-only";
import { cookies } from "next/headers";
import { db } from "../db";
import { env } from "../env";
import { Errors } from "../errors";
import { randomToken } from "../crypto";
import { priceCart, type PricingCoupon } from "@/lib/pricing";
import type { CartLine, CartView } from "@/lib/storefront/types";

const MAX_QTY = 99;

export function cartCookieName(tenantId: string) {
  return `sc_cart_${tenantId.replace(/-/g, "").slice(0, 12)}`;
}

async function cartToken(tenantId: string) {
  return (await cookies()).get(cartCookieName(tenantId))?.value ?? null;
}

export async function getCart(tenantId: string) {
  const token = await cartToken(tenantId);
  if (!token) return null;
  const cart = await db.cart.findUnique({ where: { token }, include: { items: { orderBy: { createdAt: "asc" } } } });
  return cart && cart.tenantId === tenantId ? cart : null;
}

async function getOrCreateCart(tenantId: string, customerId: string | null) {
  const existing = await getCart(tenantId);
  if (existing) return existing;
  const token = randomToken(24);
  const cart = await db.cart.create({ data: { tenantId, token, customerId }, include: { items: true } });
  (await cookies()).set(cartCookieName(tenantId), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env().NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 60,
  });
  return cart;
}

async function loadVariant(tenantId: string, variantId: string) {
  const v = await db.productVariant.findFirst({
    where: { id: variantId, tenantId, product: { status: "ACTIVE", deletedAt: null } },
    include: { inventory: true, product: { select: { name: true } } },
  });
  if (!v) throw Errors.validation("This product is no longer available");
  const available = v.trackInventory ? v.inventory.reduce((s, l) => s + l.onHand - l.reserved, 0) : null;
  return { v, available };
}

export async function addToCart(tenantId: string, customerId: string | null, variantId: string, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) throw Errors.validation("Choose a valid quantity");
  const { v, available } = await loadVariant(tenantId, variantId);
  const cart = await getOrCreateCart(tenantId, customerId);
  const current = cart.items.find((i) => i.variantId === variantId)?.quantity ?? 0;
  const next = Math.min(MAX_QTY, current + quantity);
  if (available != null && !v.allowBackorder && next > available) {
    throw Errors.conflict(available <= 0 ? `${v.product.name} is out of stock` : `Only ${available} left in stock`);
  }
  await db.cartItem.upsert({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
    create: { cartId: cart.id, variantId, quantity: next },
    update: { quantity: next },
  });
}

export async function setCartQuantity(tenantId: string, variantId: string, quantity: number) {
  const cart = await getCart(tenantId);
  if (!cart) return;
  if (quantity <= 0) {
    await db.cartItem.deleteMany({ where: { cartId: cart.id, variantId } });
    return;
  }
  if (!Number.isInteger(quantity) || quantity > MAX_QTY) throw Errors.validation("Choose a valid quantity");
  const { v, available } = await loadVariant(tenantId, variantId);
  if (available != null && !v.allowBackorder && quantity > available) throw Errors.conflict(available <= 0 ? "Out of stock" : `Only ${available} left in stock`);
  await db.cartItem.updateMany({ where: { cartId: cart.id, variantId }, data: { quantity } });
}

export async function setCartCoupon(tenantId: string, code: string | null) {
  const cart = await getCart(tenantId);
  if (!cart) throw Errors.validation("Your cart is empty");
  if (code) {
    const coupon = await db.coupon.findUnique({ where: { tenantId_code: { tenantId, code: code.trim().toUpperCase() } } });
    if (!coupon || !coupon.isActive) throw Errors.validation("That code isn't valid");
  }
  await db.cart.update({ where: { id: cart.id }, data: { couponCode: code ? code.trim().toUpperCase() : null } });
}

/** On sign-in: attach the cookie cart to the customer and merge any cart they left on another device. */
export async function attachCartToCustomer(tenantId: string, customerId: string) {
  const cart = await getCart(tenantId);
  const older = await db.cart.findFirst({
    where: { tenantId, customerId, ...(cart ? { id: { not: cart.id } } : {}) },
    orderBy: { updatedAt: "desc" },
    include: { items: true },
  });
  if (!cart) {
    if (older) {
      (await cookies()).set(cartCookieName(tenantId), older.token, { httpOnly: true, sameSite: "lax", secure: env().NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 60 });
    }
    return;
  }
  await db.$transaction(async (tx) => {
    await tx.cart.update({ where: { id: cart.id }, data: { customerId } });
    if (older) {
      for (const item of older.items) {
        const existing = cart.items.find((i) => i.variantId === item.variantId);
        await tx.cartItem.upsert({
          where: { cartId_variantId: { cartId: cart.id, variantId: item.variantId } },
          create: { cartId: cart.id, variantId: item.variantId, quantity: item.quantity },
          update: { quantity: Math.min(MAX_QTY, Math.max(existing?.quantity ?? 0, item.quantity)) },
        });
      }
      await tx.cart.delete({ where: { id: older.id } });
    }
  });
}

export function toPricingCoupon(c: {
  code: string; type: PricingCoupon["type"]; scope: PricingCoupon["scope"]; value: number; minSubtotalMinor: number; maxDiscountMinor: number | null;
  startsAt: Date | null; endsAt: Date | null; usageLimit: number | null; usedCount: number; perCustomerLimit: number | null;
  productIds: string[]; categoryIds: string[]; customerIds: string[]; isActive: boolean;
}): PricingCoupon {
  return { ...c };
}

/** Cart lines with LIVE prices and stock from the database (never cached client values). */
export async function loadCartLines(tenantId: string, items: { variantId: string; quantity: number }[]) {
  if (!items.length) return [];
  const variants = await db.productVariant.findMany({
    where: { tenantId, id: { in: items.map((i) => i.variantId) } },
    include: {
      inventory: true,
      product: { select: { id: true, name: true, slug: true, status: true, deletedAt: true, categoryId: true, images: { orderBy: { sortOrder: "asc" }, take: 1 } } },
    },
  });
  return items.map((i) => {
    const v = variants.find((x) => x.id === i.variantId);
    if (!v) return null;
    const available = v.trackInventory ? Math.max(0, v.inventory.reduce((s, l) => s + l.onHand - l.reserved, 0)) : null;
    const issue =
      v.product.status !== "ACTIVE" || v.product.deletedAt
        ? "No longer available"
        : available != null && !v.allowBackorder && available < i.quantity
          ? available === 0
            ? "Out of stock"
            : `Only ${available} available`
          : null;
    return {
      variantId: v.id,
      productId: v.product.id,
      categoryId: v.product.categoryId,
      slug: v.product.slug,
      productName: v.product.name,
      variantTitle: v.title === "Default" ? null : v.title,
      image: v.product.images[0]?.url ?? null,
      unitPriceMinor: v.priceMinor,
      compareAtMinor: v.compareAtMinor,
      quantity: i.quantity,
      sku: v.sku,
      available,
      allowBackorder: v.allowBackorder,
      issue,
    };
  }).filter((x): x is NonNullable<typeof x> => x !== null);
}

export async function cartView(tenantId: string, currency: string, customerId: string | null): Promise<CartView> {
  const cart = await getCart(tenantId);
  if (!cart || cart.items.length === 0) return { items: [], itemCount: 0, subtotalMinor: 0, discountMinor: 0, couponCode: cart?.couponCode ?? null, couponError: null, currency };
  const lines = await loadCartLines(tenantId, cart.items);
  const coupon = cart.couponCode ? await db.coupon.findUnique({ where: { tenantId_code: { tenantId, code: cart.couponCode } } }) : null;
  const uses = coupon && customerId ? await db.couponRedemption.count({ where: { couponId: coupon.id, customerId } }) : 0;
  const pricing = priceCart({
    lines: lines.filter((l) => !l.issue).map((l) => ({ variantId: l.variantId, productId: l.productId, categoryId: l.categoryId, unitPriceMinor: l.unitPriceMinor, quantity: l.quantity })),
    coupon: coupon ? toPricingCoupon(coupon) : null,
    couponCustomerUses: uses,
    customerId,
  });
  const items: CartLine[] = lines.map((l) => ({
    variantId: l.variantId,
    productId: l.productId,
    slug: l.slug,
    productName: l.productName,
    variantTitle: l.variantTitle,
    image: l.image,
    unitPriceMinor: l.unitPriceMinor,
    compareAtMinor: l.compareAtMinor,
    quantity: l.quantity,
    lineTotalMinor: l.unitPriceMinor * l.quantity,
    available: l.available,
    issue: l.issue,
  }));
  return {
    items,
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    subtotalMinor: pricing.subtotalMinor,
    discountMinor: pricing.discountMinor,
    couponCode: cart.couponCode,
    couponError: cart.couponCode ? pricing.couponError : null,
    currency,
  };
}
