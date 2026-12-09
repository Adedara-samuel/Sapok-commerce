"use server";

import { z } from "zod";
import { runAction } from "@/server/http";
import { Errors } from "@/server/errors";
import { passwordSchema } from "@/server/password";
import { storeForAction, storefrontUrl } from "@/server/storefront/site";
import { addToCart, attachCartToCustomer, cartView, setCartCoupon, setCartQuantity } from "@/server/storefront/cart";
import { addressInput, buildQuote, placeOrder, retryOrderPayment } from "@/server/storefront/checkout";
import { deleteAddress, saveAddress, toggleWishlist } from "@/server/storefront/account";
import { getCustomer, loginCustomer, logoutCustomer, registerCustomer, requireCustomer } from "@/server/auth/customer";
import { requestCustomerPasswordReset, resetPassword } from "@/server/auth/accounts";
import { storePaymentsReady } from "@/server/payments/gateways";
import { db } from "@/server/db";
import { notifyInApp } from "@/server/notifications/service";
import { listReviews, reviewEligibility, submitReview } from "@/server/storefront/reviews";
import { requireFeature } from "@/server/entitlements/service";

/* ── Cart (guests allowed) ────────────────────────────────────────────── */

export async function cartAction(site: string) {
  return runAction(async () => {
    const { tenant, store } = await storeForAction(site);
    const c = await getCustomer(tenant.id);
    return cartView(tenant.id, store.currency, c?.id ?? null);
  });
}

export async function addToCartAction(site: string, variantId: string, quantity: number) {
  return runAction(async () => {
    const { tenant, store } = await storeForAction(site);
    const c = await getCustomer(tenant.id);
    await addToCart(tenant.id, c?.id ?? null, z.string().uuid().parse(variantId), Math.floor(quantity));
    return cartView(tenant.id, store.currency, c?.id ?? null);
  });
}

export async function setQuantityAction(site: string, variantId: string, quantity: number) {
  return runAction(async () => {
    const { tenant, store } = await storeForAction(site);
    await setCartQuantity(tenant.id, z.string().uuid().parse(variantId), Math.floor(quantity));
    const c = await getCustomer(tenant.id);
    return cartView(tenant.id, store.currency, c?.id ?? null);
  });
}

export async function couponAction(site: string, code: string | null) {
  return runAction(async () => {
    const { tenant, store } = await storeForAction(site);
    await setCartCoupon(tenant.id, code ? code.slice(0, 32) : null);
    const c = await getCustomer(tenant.id);
    return cartView(tenant.id, store.currency, c?.id ?? null);
  });
}

/* ── Customer accounts ────────────────────────────────────────────────── */

const registerInput = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  password: passwordSchema,
  marketingOptIn: z.boolean().default(false),
});

export async function registerAction(site: string, raw: z.input<typeof registerInput>) {
  return runAction(async () => {
    const { tenant } = await storeForAction(site);
    const input = registerInput.parse(raw);
    const c = await registerCustomer(tenant.id, input);
    await attachCartToCustomer(tenant.id, c.id);
  });
}

export async function loginAction(site: string, input: { email: string; password: string }) {
  return runAction(async () => {
    const { tenant } = await storeForAction(site);
    const c = await loginCustomer(tenant.id, String(input.email ?? ""), String(input.password ?? ""));
    await attachCartToCustomer(tenant.id, c.id);
  });
}

export async function logoutAction() {
  return runAction(() => logoutCustomer());
}

export async function requestResetAction(site: string, email: string) {
  return runAction(async () => {
    const { tenant, store } = await storeForAction(site);
    await requestCustomerPasswordReset(tenant.id, store.name, await storefrontUrl(site, "/account/reset-password"), email);
  });
}

export async function resetPasswordAction(input: { token: string; password: string }) {
  return runAction(() => resetPassword("CUSTOMER", input));
}

export async function saveAddressAction(site: string, id: string | null, raw: z.input<typeof addressInput>) {
  return runAction(async () => {
    const { tenant } = await storeForAction(site);
    const c = await requireCustomer(tenant.id);
    return saveAddress(c.id, id, raw);
  }, "Address saved");
}

export async function deleteAddressAction(site: string, id: string) {
  return runAction(async () => {
    const { tenant } = await storeForAction(site);
    const c = await requireCustomer(tenant.id);
    await deleteAddress(c.id, id);
  }, "Address removed");
}

export async function wishlistAction(site: string, productId: string) {
  return runAction(async () => {
    const { tenant } = await storeForAction(site);
    const c = await getCustomer(tenant.id);
    if (!c) throw Errors.unauthenticated("Sign in to save items to your wishlist");
    return toggleWishlist(tenant.id, c.id, z.string().uuid().parse(productId));
  });
}

/* ── Checkout (sign-in required) ──────────────────────────────────────── */

export async function quoteAction(site: string, input: { addressId: string | null; deliveryMethodId: string | null }) {
  return runAction(async () => {
    const { tenant } = await storeForAction(site);
    const c = await requireCustomer(tenant.id);
    const q = await buildQuote(tenant.id, c.id, input);
    return {
      options: q.options,
      issues: q.issues.map((i) => ({ variantId: i.variantId, name: i.productName, issue: i.issue })),
      pricing: { subtotalMinor: q.pricing.subtotalMinor, discountMinor: q.pricing.discountMinor, shippingMinor: q.pricing.shippingMinor, taxMinor: q.pricing.taxMinor, totalMinor: q.pricing.totalMinor, couponError: q.pricing.couponError, couponApplied: q.pricing.couponApplied },
    };
  });
}

export async function placeOrderAction(site: string, input: { addressId: string | null; deliveryMethodId: string; note: string; whatsappOptIn?: boolean }) {
  return runAction(async () => {
    const { tenant } = await storeForAction(site);
    const c = await requireCustomer(tenant.id);
    if (!(await storePaymentsReady(tenant.id))) throw Errors.integration("This store isn't accepting online payments yet. Please contact the store.");
    const base = await storefrontUrl(site, "/checkout/complete");
    return placeOrder(tenant.id, c, input, { callbackUrl: (ref) => `${base}?reference=${encodeURIComponent(ref)}` });
  });
}

export async function retryPaymentAction(site: string, orderNumber: string) {
  return runAction(async () => {
    const { tenant } = await storeForAction(site);
    const c = await requireCustomer(tenant.id);
    const base = await storefrontUrl(site, "/checkout/complete");
    return retryOrderPayment(tenant.id, c, String(orderNumber).slice(0, 40), { callbackUrl: (ref) => `${base}?reference=${encodeURIComponent(ref)}` });
  });
}

/* ── Newsletter ───────────────────────────────────────────────────────── */

export async function newsletterAction(site: string, email: string) {
  return runAction(async () => {
    const { tenant } = await storeForAction(site);
    const e = z.string().trim().toLowerCase().email("Enter a valid email").parse(email);
    const customer = await db.customer.findUnique({ where: { email: e } });
    if (customer) {
      await db.customerStoreMembership.updateMany({ where: { tenantId: tenant.id, customerId: customer.id }, data: { marketingOptIn: true } });
    }
    // Guests are recorded as an in-app notification for the vendor; no account is created for them.
    await notifyInApp({ audience: `vendor:${tenant.id}`, tenantId: tenant.id, title: "New newsletter subscriber", body: e, templateKey: "newsletter" });
  }, "Thanks for subscribing!");
}

/* ── Reviews (verified buyers only) ───────────────────────────────────── */

export async function reviewStatusAction(site: string, productId: string) {
  return runAction(async () => {
    const { tenant } = await storeForAction(site);
    const c = await getCustomer(tenant.id);
    return reviewEligibility(tenant.id, c?.id ?? null, z.string().uuid().parse(productId));
  });
}

export async function submitReviewAction(site: string, productId: string, input: { rating: number; title?: string; body: string }) {
  return runAction(async () => {
    const { tenant } = await storeForAction(site);
    const c = await requireCustomer(tenant.id);
    return submitReview(tenant.id, { id: c.id, name: c.name }, z.string().uuid().parse(productId), input);
  }, "Thanks! Your review is live.");
}

export async function reviewsAction(site: string, productId: string, page: number) {
  return runAction(async () => {
    const { tenant } = await storeForAction(site);
    await requireFeature(tenant.id, "reviews");
    return listReviews(tenant.id, z.string().uuid().parse(productId), Math.max(1, Math.floor(page)));
  });
}