import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { kvAvailable, kvPipeline } from "../kv";
import { runAction } from "../http";
import type { ThemeConfig } from "@/lib/themes/schema";
import type { OrderStatusKey } from "@/lib/order-status";
import {
  DEMO_BRANDS,
  DEMO_CATEGORIES,
  DEMO_CUSTOMERS,
  DEMO_ORDER_SEED,
  DEMO_PRODUCTS,
  DEMO_REVIEWS,
  demoTheme,
  type DemoCustomer,
  type DemoOrder,
  type DemoProduct,
  type DemoReview,
  type DemoRole,
} from "./fixtures";
import {
  DEMO_COLLECTION_PRODUCTS,
  DEMO_COLLECTIONS,
  DEMO_DELIVERY_METHODS,
  DEMO_PAYMENT,
  DEMO_RIDERS,
  DEMO_ROLES,
  DEMO_SETTINGS,
  DEMO_STAFF,
  DEMO_TICKETS,
  DEMO_ZONES,
  type DemoCollection,
  type DemoMethod,
  type DemoPayment,
  type DemoRider,
  type DemoSettings,
  type DemoStaff,
  type DemoStaffRole,
  type DemoTicket,
  type DemoZone,
} from "./vendor-fixtures";

/**
 * Isolated demo state, one copy per visitor session: in memory locally, in
 * Redis (KV) in production. Never in the database; expires after inactivity.
 * This module must never import src/server/db; a test enforces it.
 */
export const DEMO_COOKIE = "sc_demo";
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX_SESSIONS = 2000;

export type DemoAddress = { id: string; label: string | null; recipient: string; phone: string; line1: string; line2: string | null; area: string | null; city: string; state: string; landmark: string | null; instructions: string | null; isDefault: boolean };
export type DemoCoupon = {
  id: string;
  code: string;
  type: "PERCENTAGE" | "FIXED" | "FREE_SHIPPING";
  scope: "ORDER" | "PRODUCTS" | "CATEGORIES";
  value: number;
  minSubtotalMinor: number;
  maxDiscountMinor: number | null;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  productIds: string[];
  categoryIds: string[];
  isActive: boolean;
  usedCount: number;
  description: string;
};
export type DemoActivity = { at: string; actor: string; action: string; summary: string };
export type DemoCategory = (typeof DEMO_CATEGORIES)[number] & { parentId: string | null; description: string | null; sortOrder: number; isActive: boolean };
export type DemoStockMove = { id: string; at: string; variantId: string; productName: string; variantTitle: string; type: string; quantity: number; onHandAfter: number; reason: string | null };
export type DemoThemeVersion = { id: string; version: number; createdAt: string; config: ThemeConfig };
/** The store's design: the live (published) look is `theme`; this holds the editor's draft and history. */
export type DemoDesign = { templateKey: string; draft: ThemeConfig; versions: DemoThemeVersion[]; saved: Record<string, ThemeConfig> };

export type DemoState = {
  /** Shape version: sandboxes from an older shape are replaced with a fresh one. */
  v: number;
  id: string;
  createdAt: number;
  lastSeen: number;
  role: DemoRole | null;
  shopperSignedIn: boolean;
  storeOnline: boolean;
  theme: ThemeConfig;
  design: DemoDesign;
  categories: DemoCategory[];
  brands: typeof DEMO_BRANDS;
  collections: DemoCollection[];
  products: DemoProduct[];
  customers: DemoCustomer[];
  orders: DemoOrder[];
  coupons: DemoCoupon[];
  addresses: DemoAddress[];
  wishlist: string[];
  reviews: DemoReview[];
  cart: { items: { variantId: string; quantity: number }[]; couponCode: string | null };
  activity: DemoActivity[];
  stockMoves: DemoStockMove[];
  zones: DemoZone[];
  methods: DemoMethod[];
  riders: DemoRider[];
  roles: DemoStaffRole[];
  staff: DemoStaff[];
  tickets: DemoTicket[];
  settings: DemoSettings;
  payment: DemoPayment;
  seq: number;
};

export const DEMO_STATE_VERSION = 2;

/*
 * Storage. Locally: this process's memory. In production on serverless hosts
 * (Vercel), each request may run on a different instance, so the sandbox is
 * kept in Redis (KV) instead: never in the database. Each visitor's state is
 * one key with a sliding 6-hour expiry.
 */
type Store = Map<string, DemoState>;
const g = globalThis as unknown as { __sapokDemo?: Store };
const memory: Store = (g.__sapokDemo ??= new Map());
const useKv = () => kvAvailable("demo");
const kvKey = (id: string) => `demo:${id}`;

function sweep() {
  if (useKv()) return; // Redis expires keys itself
  const now = Date.now();
  for (const [k, s] of memory) if (now - s.lastSeen > TTL_MS) memory.delete(k);
  if (memory.size > MAX_SESSIONS) {
    const oldest = [...memory.values()].sort((a, b) => a.lastSeen - b.lastSeen).slice(0, memory.size - MAX_SESSIONS);
    for (const s of oldest) memory.delete(s.id);
  }
}

/** States loaded while a demo action runs; saved when it finishes (see demoAction). */
const actionScope = new AsyncLocalStorage<Map<string, DemoState>>();

async function load(id: string): Promise<DemoState | null> {
  const scoped = actionScope.getStore()?.get(id);
  if (scoped) return scoped;
  let s: DemoState | null;
  if (useKv()) {
    const [raw] = (await kvPipeline([["GET", kvKey(id)]], "demo")) as [string | null];
    s = raw ? (JSON.parse(raw) as DemoState) : null;
  } else {
    s = memory.get(id) ?? null;
  }
  // A sandbox saved before the demo gained the full vendor dashboard: start it again.
  if (s && s.v !== DEMO_STATE_VERSION) {
    const role = s.role;
    s = fresh(id);
    s.role = role;
  }
  if (s) actionScope.getStore()?.set(id, s);
  return s;
}

/** Persists a visitor's sandbox (no-op cost in memory mode: the object is already stored). */
export async function saveDemoState(s: DemoState) {
  s.lastSeen = Date.now();
  if (useKv()) await kvPipeline([["SET", kvKey(s.id), JSON.stringify(s), "EX", TTL_MS / 1000]], "demo");
  else memory.set(s.id, s);
}

/** Page reads within one render share a single load. */
const loadForRender = cache(load);

/**
 * Wraps a demo Server Action: runs it, then saves every sandbox it changed.
 * Use it instead of runAction in every demo action file.
 */
export function demoAction<T>(fn: () => Promise<T>, successMessage?: string) {
  return runAction(() =>
    actionScope.run(new Map(), async () => {
      const result = await fn();
      for (const s of actionScope.getStore()!.values()) await saveDemoState(s);
      return result;
    }),
    successMessage,
  );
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
  for (const p of products) p.collectionIds = Object.entries(DEMO_COLLECTION_PRODUCTS).filter(([, ids]) => ids.includes(p.id)).map(([c]) => c);
  const theme = demoTheme();
  const coupon = (c: Partial<DemoCoupon> & Pick<DemoCoupon, "id" | "code" | "type" | "value" | "description">): DemoCoupon => ({ scope: "ORDER", minSubtotalMinor: 0, maxDiscountMinor: null, startsAt: null, endsAt: null, usageLimit: null, perCustomerLimit: null, productIds: [], categoryIds: [], isActive: true, usedCount: 0, ...c });
  return {
    v: DEMO_STATE_VERSION,
    id,
    createdAt: Date.now(),
    lastSeen: Date.now(),
    role: null,
    shopperSignedIn: false,
    storeOnline: true,
    theme,
    design: { templateKey: "atelier", draft: structuredClone(theme), versions: [{ id: "tv-1", version: 1, createdAt: new Date(Date.now() - 30 * 86_400_000).toISOString(), config: structuredClone(theme) }], saved: {} },
    categories: DEMO_CATEGORIES.map((c, i) => ({ ...c, parentId: null, description: null, sortOrder: i, isActive: true })),
    brands: structuredClone(DEMO_BRANDS),
    collections: structuredClone(DEMO_COLLECTIONS),
    products,
    customers,
    orders,
    coupons: [
      coupon({ id: "cp-welcome", code: "WELCOME10", type: "PERCENTAGE", value: 1000, usedCount: 12, perCustomerLimit: 1, description: "10% off for first orders" }),
      coupon({ id: "cp-freeship", code: "FREESHIP", type: "FREE_SHIPPING", value: 0, minSubtotalMinor: 30_000_00, usedCount: 5, usageLimit: 100, description: "Free delivery over ₦30,000" }),
    ],
    stockMoves: [],
    zones: structuredClone(DEMO_ZONES),
    methods: structuredClone(DEMO_DELIVERY_METHODS),
    riders: structuredClone(DEMO_RIDERS),
    roles: structuredClone(DEMO_ROLES),
    staff: structuredClone(DEMO_STAFF),
    tickets: structuredClone(DEMO_TICKETS),
    settings: structuredClone(DEMO_SETTINGS),
    payment: structuredClone(DEMO_PAYMENT),
    addresses: [{ id: "addr-1", label: "Home", recipient: "Chioma Nwosu", phone: "+234 803 000 1101", line1: "14 Admiralty Way", line2: null, area: "Lekki Phase 1", city: "Lekki", state: "Lagos", landmark: "Near Circle Mall", instructions: null, isDefault: true }],
    wishlist: [],
    reviews: structuredClone(DEMO_REVIEWS),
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
  // Inside a demo action: the action's own copy (saved when it ends). Otherwise one load per render.
  return actionScope.getStore() ? load(id) : loadForRender(id);
}

/** Create (or reuse) a session. Only callable where cookies can be written (route handlers / actions). */
export async function startDemoSession() {
  sweep();
  const jar = await cookies();
  let id = await demoSessionId();
  let s = id ? await load(id) : null;
  if (!id || !s) {
    id = token(24);
    s = fresh(id);
    actionScope.getStore()?.set(id, s);
    await saveDemoState(s);
  }
  jar.set(DEMO_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: TTL_MS / 1000 });
  return s;
}

export async function resetDemoState(s: DemoState) {
  const next = fresh(s.id);
  next.role = s.role;
  actionScope.getStore()?.set(s.id, next);
  await saveDemoState(next);
  return next;
}

export function logActivity(s: DemoState, actor: string, action: string, summary: string) {
  s.activity.unshift({ at: new Date().toISOString(), actor, action, summary });
  s.activity.length = Math.min(s.activity.length, 100);
}

export function available(v: { onHand: number; reserved: number }) {
  return Math.max(0, v.onHand - v.reserved);
}
