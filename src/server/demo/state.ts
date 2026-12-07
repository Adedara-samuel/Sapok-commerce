import "server-only";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import type { ThemeConfig } from "@/lib/themes/schema";
import type { OrderStatusKey } from "@/lib/order-status";
import {
  DEMO_BRANDS,
  DEMO_CATEGORIES,
  DEMO_CUSTOMERS,
  DEMO_ORDER_SEED,
  DEMO_PRODUCTS,
  DEMO_VENDORS,
  demoTheme,
  type DemoCustomer,
  type DemoOrder,
  type DemoProduct,
  type DemoRole,
  type DemoVendor,
} from "./fixtures";

/**
 * Isolated, in-memory demo state, one copy per visitor session. Lives only in
 * this server process (never the database) and expires after inactivity.
 * This module must never import src/server/db; a test enforces it.
 */
export const DEMO_COOKIE = "sc_demo";
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX_SESSIONS = 2000;

export type DemoAddress = { id: string; label: string | null; recipient: string; phone: string; line1: string; line2: string | null; area: string | null; city: string; state: string; landmark: string | null; instructions: string | null; isDefault: boolean };
export type DemoCoupon = { code: string; type: "PERCENTAGE" | "FIXED" | "FREE_SHIPPING"; value: number; minSubtotalMinor: number; isActive: boolean; usedCount: number; usageLimit: number | null; description: string };
export type DemoActivity = { at: string; actor: string; action: string; summary: string };

export type DemoState = {
  id: string;
  createdAt: number;
  lastSeen: number;
  role: DemoRole | null;
  shopperSignedIn: boolean;
  storeOnline: boolean;
  theme: ThemeConfig;
  categories: typeof DEMO_CATEGORIES;
  brands: typeof DEMO_BRANDS;
  products: DemoProduct[];
  customers: DemoCustomer[];
  orders: DemoOrder[];
  vendors: DemoVendor[];
  coupons: DemoCoupon[];
  addresses: DemoAddress[];
  wishlist: string[];
  cart: { items: { variantId: string; quantity: number }[]; couponCode: string | null };
  activity: DemoActivity[];
  seq: number;
};

type Store = Map<string, DemoState>;
const g = globalThis as unknown as { __sapokDemo?: Store };
const store: Store = (g.__sapokDemo ??= new Map());

function sweep() {
  const now = Date.now();
  for (const [k, s] of store) if (now - s.lastSeen > TTL_MS) store.delete(k);
  if (store.size > MAX_SESSIONS) {
    const oldest = [...store.values()].sort((a, b) => a.lastSeen - b.lastSeen).slice(0, store.size - MAX_SESSIONS);
    for (const s of oldest) store.delete(s.id);
  }
}

const daysAgo = (d: number, hour = 11) => {
  const t = new Date();
  t.setDate(t.getDate() - d);
  t.setHours(hour, (d * 7) % 60, 0, 0);
  return t.toISOString();
};

export function token(n = 12) {
  return randomBytes(n).toString("base64url");
}

function seedOrders(products: DemoProduct[], customers: DemoCustomer[]): DemoOrder[] {
  const flow: OrderStatusKey[] = ["CONFIRMED", "PROCESSING", "PACKAGED", "DISPATCHED", "IN_TRANSIT", "DELIVERED"];
  return DEMO_ORDER_SEED.map(([customerId, lines, status, ago, paid], i) => {
    const cust = customers.find((c) => c.id === customerId)!;
    const items = lines.map(([pid, vi, qty]) => {
      const p = products.find((x) => x.id === pid)!;
      const v = p.variants[Math.min(vi, p.variants.length - 1)];
      return { productId: p.id, variantId: v.id, name: p.name, variantTitle: v.title === "Default" ? null : v.title, image: p.images[0] ?? null, unitPriceMinor: v.priceMinor, quantity: qty };
    });
    const subtotal = items.reduce((s, it) => s + it.unitPriceMinor * it.quantity, 0);
    const shipping = subtotal >= 100_000_00 ? 0 : 2_500_00;
    const placed = daysAgo(ago, 9 + (i % 8));
    const history: DemoOrder["history"] = [{ status: "PENDING_PAYMENT", at: placed, note: "Order placed", actor: cust.name }];
    if (status === "CANCELLED") history.push({ status: "CANCELLED", at: daysAgo(ago, 18), note: "Payment not completed in time", actor: "System" });
    else if (status !== "PENDING_PAYMENT") {
      const upto = flow.indexOf(status);
      flow.slice(0, upto + 1).forEach((s, k) => history.push({ status: s, at: daysAgo(Math.max(0, ago - k), 10 + k), note: s === "CONFIRMED" ? "Payment verified (simulated)" : null, actor: s === "CONFIRMED" ? "Payments" : "Tunde Bello" }));
    }
    return {
      id: `o-${i + 1}`,
      orderNumber: `SAP-${1001 + i}`,
      customerId,
      status,
      paid,
      fulfilment: "DELIVERY",
      items,
      subtotalMinor: subtotal,
      discountMinor: 0,
      shippingMinor: shipping,
      taxMinor: 0,
      totalMinor: subtotal + shipping,
      couponCode: null,
      placedAt: placed,
      address: { recipient: cust.name, phone: cust.phone, line1: `${12 + i} Admiralty Way`, area: cust.city, city: cust.city, state: cust.state },
      history,
      trackingToken: `demo-track-${i + 1}-${token(9)}`,
      riderName: ["DISPATCHED", "IN_TRANSIT", "DELIVERED"].includes(status) ? "Musa (demo rider)" : null,
      note: null,
    };
  });
}

function fresh(id: string): DemoState {
  const products = structuredClone(DEMO_PRODUCTS);
  const customers = structuredClone(DEMO_CUSTOMERS);
  const orders = seedOrders(products, customers);
  // Reserve stock for the unpaid order so availability is consistent.
  for (const o of orders.filter((x) => x.status === "PENDING_PAYMENT"))
    for (const it of o.items) {
      const v = products.flatMap((p) => p.variants).find((x) => x.id === it.variantId);
      if (v) v.reserved += it.quantity;
    }
  return {
    id,
    createdAt: Date.now(),
    lastSeen: Date.now(),
    role: null,
    shopperSignedIn: false,
    storeOnline: true,
    theme: demoTheme(),
    categories: structuredClone(DEMO_CATEGORIES),
    brands: structuredClone(DEMO_BRANDS),
    products,
    customers,
    orders,
    vendors: structuredClone(DEMO_VENDORS),
    coupons: [
      { code: "WELCOME10", type: "PERCENTAGE", value: 1000, minSubtotalMinor: 0, isActive: true, usedCount: 12, usageLimit: null, description: "10% off for first orders" },
      { code: "FREESHIP", type: "FREE_SHIPPING", value: 0, minSubtotalMinor: 30_000_00, isActive: true, usedCount: 5, usageLimit: 100, description: "Free delivery over ₦30,000" },
    ],
    addresses: [{ id: "addr-1", label: "Home", recipient: "Chioma Nwosu", phone: "+234 803 000 1101", line1: "14 Admiralty Way", line2: null, area: "Lekki Phase 1", city: "Lekki", state: "Lagos", landmark: "Near Circle Mall", instructions: null, isDefault: true }],
    wishlist: [],
    cart: { items: [], couponCode: null },
    activity: [{ at: new Date().toISOString(), actor: "System", action: "demo.started", summary: "Demo environment created" }],
    seq: DEMO_ORDER_SEED.length,
  };
}

/** Session id from the cookie (read-only; pages can't set cookies). */
export async function demoSessionId() {
  const v = (await cookies()).get(DEMO_COOKIE)?.value;
  return v && /^[A-Za-z0-9_-]{16,64}$/.test(v) ? v : null;
}

/** The visitor's state, or null when they need to (re)start a session via /demo/start. */
export async function getDemoState(): Promise<DemoState | null> {
  sweep();
  const id = await demoSessionId();
  if (!id) return null;
  const s = store.get(id);
  if (!s) return null;
  s.lastSeen = Date.now();
  return s;
}

/** Create (or reuse) a session. Only callable where cookies can be written (route handlers / actions). */
export async function startDemoSession() {
  sweep();
  const jar = await cookies();
  let id = await demoSessionId();
  if (!id || !store.has(id)) {
    id = token(24);
    store.set(id, fresh(id));
  }
  jar.set(DEMO_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: TTL_MS / 1000 });
  return store.get(id)!;
}

export function resetDemoState(s: DemoState) {
  const next = fresh(s.id);
  next.role = s.role;
  store.set(s.id, next);
  return next;
}

export function logActivity(s: DemoState, actor: string, action: string, summary: string) {
  s.activity.unshift({ at: new Date().toISOString(), actor, action, summary });
  s.activity.length = Math.min(s.activity.length, 100);
}

export function available(v: { onHand: number; reserved: number }) {
  return Math.max(0, v.onHand - v.reserved);
}
