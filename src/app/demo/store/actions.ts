"use server";

import { z } from "zod";
import { runAction } from "@/server/http";
import { Errors } from "@/server/errors";
import { currentDemoPass } from "@/server/marketing/demo-pass";
import { getDemoState, token } from "@/server/demo/state";
import { DEMO_IDENTITIES, DEMO_PASSWORD } from "@/server/demo/fixtures";
import { demoAddToCart, demoCartView, demoPlaceOrder, demoQuote, demoSetCoupon, demoSetQuantity } from "@/server/demo/commerce";

/**
 * Demo storefront actions: same signatures as the production storefront
 * actions (src/app/store/actions.ts) so the shared storefront UI works
 * unchanged. Everything operates on the visitor's in-memory sandbox; no
 * database writes, no real payments.
 */
async function sandbox() {
  const pass = await currentDemoPass();
  if (!pass.active) throw Errors.forbidden("Unlock the live demo first");
  const s = await getDemoState();
  if (!s) throw Errors.notFound("Demo session expired. Reload the page to start a new one.");
  return s;
}
const shopper = async () => {
  const s = await sandbox();
  if (!s.shopperSignedIn) throw Errors.unauthenticated(`Sign in as ${DEMO_IDENTITIES.customer.email} (password ${DEMO_PASSWORD})`);
  return s;
};

export async function cartAction(_site: string) {
  return runAction(async () => demoCartView(await sandbox()));
}
export async function addToCartAction(_site: string, variantId: string, quantity: number) {
  return runAction(async () => {
    const s = await sandbox();
    demoAddToCart(s, String(variantId), Math.floor(quantity));
    return demoCartView(s);
  });
}
export async function setQuantityAction(_site: string, variantId: string, quantity: number) {
  return runAction(async () => {
    const s = await sandbox();
    demoSetQuantity(s, String(variantId), Math.floor(quantity));
    return demoCartView(s);
  });
}
export async function couponAction(_site: string, code: string | null) {
  return runAction(async () => {
    const s = await sandbox();
    demoSetCoupon(s, code ? code.slice(0, 32) : null);
    return demoCartView(s);
  });
}

export async function registerAction(_site: string, _raw: { name: string; email: string; password: string; phone?: string; marketingOptIn?: boolean }) {
  return runAction(async () => {
    const s = await sandbox();
    // Demo: registration isn't stored; you're signed in as the demo shopper.
    s.shopperSignedIn = true;
  });
}
export async function loginAction(_site: string, input: { email: string; password: string }) {
  return runAction(async () => {
    const s = await sandbox();
    if (String(input.email).trim().toLowerCase() !== DEMO_IDENTITIES.customer.email || input.password !== DEMO_PASSWORD) {
      throw Errors.unauthenticated(`In the demo, sign in as ${DEMO_IDENTITIES.customer.email} with password ${DEMO_PASSWORD}`);
    }
    s.shopperSignedIn = true;
  });
}
export async function logoutAction() {
  return runAction(async () => {
    const s = await sandbox();
    s.shopperSignedIn = false;
  });
}
export async function requestResetAction(_site: string, _email: string) {
  return runAction(async () => {
    await sandbox();
  });
}
export async function resetPasswordAction(_input: { token: string; password: string }) {
  return runAction(async () => {
    throw Errors.validation("Password reset isn't available in the demo");
  });
}

const addr = z.object({
  label: z.string().trim().max(40).optional().or(z.literal("")),
  recipient: z.string().trim().min(2, "Enter the recipient's name").max(120),
  phone: z.string().trim().min(7, "Enter a valid phone number").max(20),
  line1: z.string().trim().min(3, "Enter the street address").max(200),
  line2: z.string().trim().max(200).optional().or(z.literal("")),
  area: z.string().trim().max(80).optional().or(z.literal("")),
  city: z.string().trim().min(2, "Enter the city").max(80),
  state: z.string().trim().min(2, "Choose a state").max(40),
  landmark: z.string().trim().max(120).optional().or(z.literal("")),
  instructions: z.string().trim().max(300).optional().or(z.literal("")),
  isDefault: z.boolean().default(false),
});

export async function saveAddressAction(_site: string, id: string | null, raw: z.input<typeof addr>) {
  return runAction(async () => {
    const s = await shopper();
    const a = addr.parse(raw);
    const data = { label: a.label || null, recipient: a.recipient, phone: a.phone, line1: a.line1, line2: a.line2 || null, area: a.area || null, city: a.city, state: a.state, landmark: a.landmark || null, instructions: a.instructions || null, isDefault: a.isDefault || s.addresses.length === 0 };
    if (data.isDefault) s.addresses.forEach((x) => (x.isDefault = false));
    if (id) {
      const ex = s.addresses.find((x) => x.id === id);
      if (!ex) throw Errors.notFound("Address");
      Object.assign(ex, data);
      return { id };
    }
    const created = { id: `addr-${token(6)}`, ...data };
    s.addresses.push(created);
    return { id: created.id };
  }, "Address saved");
}
export async function deleteAddressAction(_site: string, id: string) {
  return runAction(async () => {
    const s = await shopper();
    s.addresses = s.addresses.filter((a) => a.id !== id);
  }, "Address removed");
}
export async function wishlistAction(_site: string, productId: string) {
  return runAction(async () => {
    const s = await shopper();
    const has = s.wishlist.includes(productId);
    s.wishlist = has ? s.wishlist.filter((x) => x !== productId) : [...s.wishlist, productId];
    return { saved: !has };
  });
}

export async function quoteAction(_site: string, input: { addressId: string | null; deliveryMethodId: string | null }) {
  return runAction(async () => {
    const s = await shopper();
    const q = demoQuote(s, input);
    return {
      options: q.options,
      issues: q.ls.filter((l) => l.issue).map((l) => ({ variantId: l.v.id, name: l.p.name, issue: l.issue })),
      pricing: { subtotalMinor: q.pricing.subtotalMinor, discountMinor: q.pricing.discountMinor, shippingMinor: q.pricing.shippingMinor, taxMinor: q.pricing.taxMinor, totalMinor: q.pricing.totalMinor, couponError: q.pricing.couponError, couponApplied: q.pricing.couponApplied },
    };
  });
}
export async function placeOrderAction(_site: string, input: { addressId: string | null; deliveryMethodId: string; note: string }) {
  return runAction(async () => demoPlaceOrder(await shopper(), input));
}
export async function retryPaymentAction(_site: string, orderNumber: string) {
  return runAction(async () => {
    const s = await shopper();
    const o = s.orders.find((x) => x.orderNumber === orderNumber && x.status === "PENDING_PAYMENT");
    if (!o) throw Errors.conflict("This order no longer needs payment");
    return { authorizationUrl: `/demo/store/checkout/pay?order=${encodeURIComponent(orderNumber)}`, reference: `DEMO-ORD-${token(6)}` };
  });
}
export async function newsletterAction(_site: string, email: string) {
  return runAction(async () => {
    await sandbox();
    z.string().trim().email("Enter a valid email").parse(email);
  }, "Thanks for subscribing! (demo)");
}
