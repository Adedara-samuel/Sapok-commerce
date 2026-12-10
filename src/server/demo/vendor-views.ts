import "server-only";
import type { DashboardData } from "@/app/vendor/(dashboard)/dashboard-view";
import type { OrderListRow, OrdersSP } from "@/app/vendor/(dashboard)/orders/view";
import type { OrderDetailData } from "@/app/vendor/(dashboard)/orders/[id]/view";
import type { ProductRow } from "@/app/vendor/(dashboard)/products/table";
import type { ProductsSP } from "@/app/vendor/(dashboard)/products/view";
import type { ProductDraft } from "@/app/vendor/(dashboard)/products/product-draft";
import type { CustomerDetailData, CustomerRow, CustomersSP } from "@/app/vendor/(dashboard)/customers/view";
import type { InventoryRow, InventorySP, StockMove } from "@/app/vendor/(dashboard)/inventory/view";
import type { CatalogData } from "@/app/vendor/(dashboard)/catalog/view";
import type { ReviewsData, ReviewsSP } from "@/app/vendor/(dashboard)/reviews/view";
import type { CouponRow } from "@/app/vendor/(dashboard)/discounts/view";
import type { SettingsData } from "@/app/vendor/(dashboard)/settings/view";
import type { StaffData } from "@/app/vendor/(dashboard)/staff/view";
import type { ReportsData } from "@/app/vendor/(dashboard)/reports/view";
import { dayKeys } from "@/lib/range";
import type { DemoOrder, DemoProduct } from "./fixtures";
import { available, type DemoState } from "./state";

/**
 * Turns the visitor's sandbox into the exact data the real dashboard screens
 * take, so the demo renders the same views a vendor sees.
 */
const DAY = 86_400_000;
const PAGE = 20;
const paid = (o: DemoOrder) => o.paid;
const refundedOf = (o: DemoOrder) => (o.refunds ?? []).filter((r) => r.status !== "FAILED").reduce((t, r) => t + r.amountMinor, 0);
export const paymentStatusOf = (o: DemoOrder) => {
  if (!o.paid) return o.status === "CANCELLED" ? "UNPAID" : "PENDING";
  const r = refundedOf(o);
  return r === 0 ? "PAID" : r >= o.totalMinor ? "REFUNDED" : "PARTIALLY_REFUNDED";
};
const OPEN = ["CONFIRMED", "PROCESSING", "PACKAGED", "READY_FOR_PICKUP", "DISPATCHED", "IN_TRANSIT"];
const page = <T,>(list: T[], p: number, size = PAGE) => ({ rows: list.slice((p - 1) * size, p * size), total: list.length, pageSize: size });
const customerOf = (s: DemoState, id: string) => s.customers.find((c) => c.id === id);
const joined = (d: number) => new Date(Date.now() - d * DAY).toISOString();

/* Dashboard */

function salesBetween(s: DemoState, from: number, to: number) {
  const list = s.orders.filter((o) => paid(o) && Date.parse(o.placedAt) >= from && Date.parse(o.placedAt) < to);
  return { list, total: list.reduce((t, o) => t + o.totalMinor, 0) };
}
const pct = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 1000) / 10 : null);

export function demoDashboard(s: DemoState, days: number): DashboardData {
  const now = Date.now();
  const cur = salesBetween(s, now - days * DAY, now + DAY);
  const prev = salesBetween(s, now - 2 * days * DAY, now - days * DAY);
  const today = new Date();
  const from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (days - 1)));
  const byProduct = new Map<string, { name: string; revenueMinor: number; units: number }>();
  for (const o of cur.list)
    for (const it of o.items) {
      const e = byProduct.get(it.productId) ?? { name: it.name, revenueMinor: 0, units: 0 };
      e.revenueMinor += it.unitPriceMinor * it.quantity;
      e.units += it.quantity;
      byProduct.set(it.productId, e);
    }
  return {
    totalSalesMinor: cur.total,
    salesChangePct: pct(cur.total, prev.total),
    paidOrders: cur.list.length,
    ordersChangePct: pct(cur.list.length, prev.list.length),
    averageOrderMinor: cur.list.length ? Math.round(cur.total / cur.list.length) : 0,
    pendingOrders: s.orders.filter((o) => ["CONFIRMED", "PROCESSING", "PACKAGED", "READY_FOR_PICKUP"].includes(o.status)).length,
    inDelivery: s.orders.filter((o) => ["DISPATCHED", "IN_TRANSIT"].includes(o.status)).length,
    customerCount: s.customers.length,
    series: dayKeys(from, today).map((d) => ({ date: d, revenue: cur.list.filter((o) => o.placedAt.slice(0, 10) === d).reduce((t, o) => t + o.totalMinor, 0) })),
    topProducts: [...byProduct.values()].sort((a, b) => b.revenueMinor - a.revenueMinor).slice(0, 5),
    recentOrders: s.orders.slice(0, 6).map((o) => ({ id: o.id, orderNumber: o.orderNumber, customerName: customerOf(s, o.customerId)?.name ?? "Customer", placedAt: o.placedAt, status: o.status, totalMinor: o.totalMinor, currency: "NGN" })),
    lowStock: s.products
      .filter((p) => p.status === "ACTIVE")
      .flatMap((p) => p.variants.filter((v) => v.trackInventory !== false).map((v) => ({ variantId: v.id, productName: p.name, title: v.title, available: available(v), threshold: v.lowStockThreshold })))
      .filter((x) => x.available <= x.threshold)
      .slice(0, 6),
  };
}

export function demoChecklist(s: DemoState, base: string) {
  return [
    { done: Boolean(s.settings.logoUrl), label: "Add your logo and store details", href: `${base}/settings` },
    { done: s.products.length > 0, label: "Add your first product", href: `${base}/products/new` },
    { done: s.zones.some((z) => z.isActive), label: "Set delivery zones and fees", href: `${base}/delivery` },
    { done: Boolean(s.payment.last4 && s.payment.isEnabled), label: "Connect your Paystack account to get paid", href: `${base}/payments` },
    { done: s.settings.isOnline, label: "Put your store online", href: `${base}/settings` },
  ];
}

/* Orders */

export function demoOrderRows(s: DemoState, sp: OrdersSP, p: number) {
  const q = sp.q?.trim().toLowerCase();
  const list = s.orders
    .filter((o) => !sp.status || sp.status === "all" || (sp.status === "open" ? OPEN.includes(o.status) : o.status === sp.status))
    .filter((o) => !sp.payment || sp.payment === "all" || paymentStatusOf(o) === sp.payment)
    .filter((o) => !sp.from || o.placedAt.slice(0, 10) >= sp.from)
    .filter((o) => !sp.to || o.placedAt.slice(0, 10) <= sp.to)
    .filter((o) => {
      if (!q) return true;
      const c = customerOf(s, o.customerId);
      return o.orderNumber.toLowerCase().includes(q) || (c?.name.toLowerCase().includes(q) ?? false) || (c?.email.toLowerCase().includes(q) ?? false);
    });
  const { rows, total, pageSize } = page(list, p);
  return {
    total,
    pageSize,
    rows: rows.map(
      (o): OrderListRow => {
        const c = customerOf(s, o.customerId);
        return { id: o.id, orderNumber: o.orderNumber, placedAt: o.placedAt, customerName: c?.name ?? "Customer", customerEmail: c?.email ?? "", status: o.status, paymentStatus: paymentStatusOf(o), fulfilment: o.fulfilment, itemCount: o.items.reduce((t, i) => t + i.quantity, 0), totalMinor: o.totalMinor, currency: "NGN" };
      },
    ),
  };
}

export function demoOrderDetail(s: DemoState, id: string): OrderDetailData | null {
  const o = s.orders.find((x) => x.id === id);
  if (!o) return null;
  const c = customerOf(s, o.customerId);
  const findSku = (variantId: string) => s.products.flatMap((p) => p.variants).find((v) => v.id === variantId)?.sku ?? null;
  const ref = `DEMO-${o.orderNumber}`;
  const history = o.history.map((h, i) => ({ id: `${o.id}-h${i}`, fromStatus: i === 0 ? null : o.history[i - 1].status, toStatus: h.status, note: h.note, createdAt: h.at, actorName: h.actor, actorType: "system" }));
  const dispatched = o.history.find((h) => h.status === "DISPATCHED")?.at ?? null;
  const delivered = o.history.find((h) => h.status === "DELIVERED")?.at ?? null;
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    paymentStatus: paymentStatusOf(o),
    fulfilment: o.fulfilment,
    placedAt: o.placedAt,
    reservationExpiresAt: o.status === "PENDING_PAYMENT" ? new Date(Date.parse(o.placedAt) + 30 * 60_000).toISOString() : null,
    currency: "NGN",
    items: o.items.map((it, i) => ({ id: `${o.id}-i${i}`, productId: it.productId, productName: it.name, variantTitle: it.variantTitle, sku: findSku(it.variantId), imageUrl: it.image, unitPriceMinor: it.unitPriceMinor, quantity: it.quantity, lineTotalMinor: it.unitPriceMinor * it.quantity })),
    subtotalMinor: o.subtotalMinor,
    discountMinor: o.discountMinor,
    couponCode: o.couponCode,
    shippingMinor: o.shippingMinor,
    taxMinor: o.taxMinor,
    totalMinor: o.totalMinor,
    payments: o.paid || o.status === "PENDING_PAYMENT" ? [{ id: `${o.id}-pay`, provider: "PAYSTACK", channel: o.paid ? "card (simulated)" : null, reference: ref, failureReason: null, status: o.paid ? "SUCCESS" : "PENDING", amountMinor: o.totalMinor, currency: "NGN" }] : [],
    refunds: (o.refunds ?? []).map((r) => ({ id: r.id, status: r.status === "SUCCESS" ? "COMPLETED" : r.status, reason: r.reason, createdAt: r.at, amountMinor: r.amountMinor })),
    history,
    customer: { id: o.customerId, name: c?.name ?? "Customer", email: c?.email ?? "", phone: c?.phone ?? null },
    customerNote: o.note,
    shippingAddress: o.address,
    shipment: dispatched || o.riderName || o.carrier ? { rider: o.riderName ? { name: o.riderName, phone: o.riderPhone ?? "+234 800 000 0001" } : null, carrier: o.carrier ?? (o.riderName ? "In-house rider" : null), trackingRef: o.trackingRef ?? null, dispatchedAt: dispatched, deliveredAt: delivered, receivedBy: o.receivedBy ?? null } : null,
    trackingToken: o.trackingToken,
  };
}

/* Products */

const catName = (s: DemoState, id: string) => s.categories.find((c) => c.id === id)?.name ?? null;
const updatedAtOf = (p: DemoProduct) => p.updatedAt ?? new Date(Date.now() - p.createdDaysAgo * DAY).toISOString();

export function demoProductRows(s: DemoState, sp: ProductsSP, p: number) {
  const q = sp.q?.trim().toLowerCase();
  let list = s.products
    .filter((x) => !sp.status || sp.status === "all" || x.status === sp.status)
    .filter((x) => !sp.category || sp.category === "all" || x.categoryId === sp.category)
    .filter((x) => !q || x.name.toLowerCase().includes(q) || x.tags.some((t) => t.includes(q)) || x.variants.some((v) => v.sku.toLowerCase().includes(q)));
  list = sp.sort === "name" ? [...list].sort((a, b) => a.name.localeCompare(b.name)) : sp.sort === "oldest" ? [...list].sort((a, b) => updatedAtOf(a).localeCompare(updatedAtOf(b))) : [...list].sort((a, b) => updatedAtOf(b).localeCompare(updatedAtOf(a)));
  const { rows, total, pageSize } = page(list, p);
  return {
    total,
    pageSize,
    rows: rows.map((x): ProductRow => {
      const prices = x.variants.map((v) => v.priceMinor);
      const tracked = x.variants.some((v) => v.trackInventory !== false);
      const stock = x.variants.reduce((t, v) => t + available(v), 0);
      return { id: x.id, name: x.name, status: x.status, isFeatured: x.isFeatured, category: catName(s, x.categoryId), image: x.images[0] ?? null, variantCount: x.variants.length, minPrice: Math.min(...prices), maxPrice: Math.max(...prices), sku: x.variants.length === 1 ? x.variants[0].sku : null, stock, tracked, lowStock: x.variants.some((v) => available(v) <= v.lowStockThreshold), updatedAt: updatedAtOf(x) };
    }),
  };
}

export function demoTaxonomy(s: DemoState) {
  return { categories: s.categories.map((c) => ({ id: c.id, name: c.name })), brands: s.brands.map((b) => ({ id: b.id, name: b.name })), collections: s.collections.map((c) => ({ id: c.id, name: c.name })) };
}

export function demoProductDraft(s: DemoState, id: string): ProductDraft | null {
  const p = s.products.find((x) => x.id === id);
  if (!p) return null;
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    type: p.type ?? "PHYSICAL",
    status: p.status,
    shortDescription: p.shortDescription,
    description: p.description,
    specifications: p.specifications,
    categoryId: p.categoryId || null,
    brandId: s.brands.find((b) => b.name === p.brand)?.id ?? null,
    tags: p.tags,
    isFeatured: p.isFeatured,
    options: p.options,
    variants: p.variants.map((v) => ({ id: v.id, title: v.title, optionValues: v.optionValues, sku: v.sku, priceMinor: v.priceMinor, compareAtMinor: v.compareAtMinor, costMinor: v.costMinor, trackInventory: v.trackInventory !== false, allowBackorder: v.allowBackorder ?? false, lowStockThreshold: v.lowStockThreshold, initialStock: 0, onHand: v.onHand })),
    images: p.images.map((url) => ({ url, alt: p.name })),
    seoTitle: p.seoTitle ?? "",
    seoDescription: p.seoDescription ?? "",
    collectionIds: p.collectionIds ?? [],
  };
}

/* Customers */

function customerStats(s: DemoState, id: string) {
  const mine = s.orders.filter((o) => o.customerId === id);
  const paidOnes = mine.filter(paid);
  const spent = paidOnes.reduce((t, o) => t + o.totalMinor - refundedOf(o), 0);
  return { mine, paidOnes, spent, last: mine[0]?.placedAt ?? null };
}

export function demoCustomerRows(s: DemoState, sp: CustomersSP, p: number) {
  const q = sp.q?.trim().toLowerCase();
  let list = s.customers.filter((c) => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.phone.replace(/\s/g, "").includes(q.replace(/\s/g, "")));
  const rowsAll: CustomerRow[] = list.map((c) => {
    const st = customerStats(s, c.id);
    return { id: c.id, name: c.name, email: c.email, phone: c.phone, isBlocked: c.blocked ?? false, orders: st.paidOnes.length, spentMinor: st.spent, lastOrderAt: st.last, joinedAt: joined(c.joinedDaysAgo) };
  });
  list = [];
  rowsAll.sort(sp.sort === "recent-order" ? (a, b) => String(b.lastOrderAt ?? "").localeCompare(String(a.lastOrderAt ?? "")) : (a, b) => String(b.joinedAt).localeCompare(String(a.joinedAt)));
  return page(rowsAll, p);
}

export function demoCustomerDetail(s: DemoState, id: string): CustomerDetailData | null {
  const c = s.customers.find((x) => x.id === id);
  if (!c) return null;
  const st = customerStats(s, id);
  const addrs = new Map<string, CustomerDetailData["addresses"][number]>();
  for (const o of st.mine) if (o.address) addrs.set(`${o.address.line1}|${o.address.city}`, o.address);
  return {
    customer: { id: c.id, name: c.name, email: c.email, phone: c.phone },
    membership: { isBlocked: c.blocked ?? false, createdAt: joined(c.joinedDaysAgo), marketingOptIn: c.marketingOptIn ?? c.joinedDaysAgo % 2 === 0, notes: c.notes ?? null },
    stats: { orders: st.paidOnes.length, spentMinor: st.spent, averageMinor: st.paidOnes.length ? Math.round(st.spent / st.paidOnes.length) : 0, lastOrderAt: st.last },
    orders: st.mine.map((o) => ({ id: o.id, orderNumber: o.orderNumber, placedAt: o.placedAt, status: o.status, itemCount: o.items.length, totalMinor: o.totalMinor, currency: "NGN" })),
    addresses: [...addrs.values()],
  };
}

/* Inventory */

export function demoInventory(s: DemoState, sp: InventorySP, p: number) {
  const q = sp.q?.trim().toLowerCase();
  const all: InventoryRow[] = s.products
    .filter((x) => x.status !== "ARCHIVED" && (!q || x.name.toLowerCase().includes(q)))
    .flatMap((x) =>
      x.variants
        .filter((v) => v.trackInventory !== false)
        .map((v) => {
          const a = available(v);
          return { variantId: v.id, productId: x.id, productName: x.name, title: v.title, image: x.images[0] ?? null, sku: v.sku, onHand: v.onHand, reserved: v.reserved, available: a, threshold: v.lowStockThreshold, state: a <= 0 ? "out" : a <= v.lowStockThreshold ? "low" : "ok" };
        }),
    );
  const filtered = all.filter((r) => !sp.filter || sp.filter === "all" || (sp.filter === "low" ? r.state === "low" : r.state === "out"));
  return { ...page(filtered, p, 25), counts: { all: all.length, low: all.filter((r) => r.state === "low").length, out: all.filter((r) => r.state === "out").length } };
}

export const demoStockMoves = (s: DemoState): StockMove[] => s.stockMoves.slice(0, 15).map((m) => ({ id: m.id, createdAt: m.at, productName: m.productName, variantTitle: m.variantTitle, type: m.type, quantity: m.quantity, onHandAfter: m.onHandAfter, reason: m.reason }));

/* Catalog, reviews, discounts */

export function demoCatalog(s: DemoState): CatalogData {
  return {
    categories: s.categories.map((c) => ({ id: c.id, name: c.name, parentId: c.parentId, description: c.description, imageUrl: c.imageUrl || null, sortOrder: c.sortOrder, isActive: c.isActive, productCount: s.products.filter((p) => p.categoryId === c.id).length })),
    brands: s.brands.map((b) => ({ id: b.id, name: b.name, logoUrl: b.logoUrl, productCount: s.products.filter((p) => p.brand === b.name).length })),
    collections: s.collections.map((c) => ({ ...c, productCount: s.products.filter((p) => p.collectionIds?.includes(c.id)).length })),
  };
}

export function demoReviews(s: DemoState, sp: ReviewsSP, p: number): ReviewsData {
  const visible = s.reviews.filter((r) => !r.hidden);
  const list = s.reviews
    .filter((r) => !sp.status || sp.status === "all" || (sp.status === "HIDDEN" ? r.hidden : !r.hidden))
    .filter((r) => !Number(sp.rating) || r.rating === Number(sp.rating))
    .sort((a, b) => a.daysAgo - b.daysAgo);
  const { rows, total, pageSize } = page(list, p);
  return {
    average: visible.length ? visible.reduce((t, r) => t + r.rating, 0) / visible.length : 0,
    published: visible.length,
    total,
    page: p,
    pageSize,
    rows: rows.map((r) => ({ id: r.id, rating: r.rating, title: r.title, body: r.body, status: r.hidden ? "HIDDEN" : "PUBLISHED", authorName: r.authorName, createdAt: new Date(Date.now() - r.daysAgo * DAY).toISOString(), vendorReply: r.vendorReply, product: { id: r.productId, name: s.products.find((x) => x.id === r.productId)?.name ?? "Product" } })),
  };
}

export const demoCoupons = (s: DemoState): CouponRow[] => s.coupons.map((c) => ({ ...c }));

/* Settings, staff */

export function demoSettings(s: DemoState): SettingsData {
  const { policies, isOnline, offlineMessage, ...general } = s.settings;
  return {
    general,
    policies,
    isOnline,
    offlineMessage,
    whatsapp: { comingSoon: true, enabled: false, planIncludes: true, platformReady: false, log: [] },
    storeUrl: "/demo/store",
    redirects: [],
  };
}

export function demoStaff(s: DemoState): StaffData {
  return {
    users: s.staff.map((u) => ({ id: u.id, name: u.name, email: u.email, isOwner: u.isOwner, status: u.status, roleId: u.roleId, roleName: s.roles.find((r) => r.id === u.roleId)?.name ?? "—", lastLoginAt: u.lastLoginAt })),
    roles: s.roles.map((r) => ({ ...r, memberCount: s.staff.filter((u) => u.roleId === r.id).length })),
  };
}

/* Reports */

export function demoReports(s: DemoState, range: { from: Date; to: Date }): ReportsData {
  const list = s.orders.filter((o) => paid(o) && Date.parse(o.placedAt) >= range.from.getTime() && Date.parse(o.placedAt) <= range.to.getTime());
  const gross = list.reduce((t, o) => t + o.totalMinor, 0);
  const sum = (f: (o: DemoOrder) => number) => list.reduce((t, o) => t + f(o), 0);
  const prodMap = new Map<string, { name: string; revenueMinor: number; units: number }>();
  const catMap = new Map<string, { name: string; revenueMinor: number; units: number }>();
  const custMap = new Map<string, { id: string; name: string; email: string; orders: number; spentMinor: number }>();
  let revenue = 0;
  let cost = 0;
  let covered = 0;
  for (const o of list) {
    const c = customerOf(s, o.customerId);
    const cm = custMap.get(o.customerId) ?? { id: o.customerId, name: c?.name ?? "Customer", email: c?.email ?? "", orders: 0, spentMinor: 0 };
    cm.orders += 1;
    cm.spentMinor += o.totalMinor;
    custMap.set(o.customerId, cm);
    for (const it of o.items) {
      const line = it.unitPriceMinor * it.quantity;
      const pm = prodMap.get(it.productId) ?? { name: it.name, revenueMinor: 0, units: 0 };
      pm.revenueMinor += line;
      pm.units += it.quantity;
      prodMap.set(it.productId, pm);
      const prod = s.products.find((x) => x.id === it.productId);
      const cat = (prod && catName(s, prod.categoryId)) ?? "Uncategorised";
      const ctm = catMap.get(cat) ?? { name: cat, revenueMinor: 0, units: 0 };
      ctm.revenueMinor += line;
      ctm.units += it.quantity;
      catMap.set(cat, ctm);
      revenue += line;
      const unitCost = prod?.variants.find((v) => v.id === it.variantId)?.costMinor;
      if (unitCost != null) {
        cost += unitCost * it.quantity;
        covered += line;
      }
    }
  }
  return {
    grossMinor: gross,
    refundedMinor: sum(refundedOf),
    orders: list.length,
    averageMinor: list.length ? Math.round(gross / list.length) : 0,
    discountMinor: sum((o) => o.discountMinor),
    shippingMinor: sum((o) => o.shippingMinor),
    taxMinor: sum((o) => o.taxMinor),
    series: dayKeys(range.from, range.to).map((d) => {
      const day = list.filter((o) => o.placedAt.slice(0, 10) === d);
      return { date: d, revenue: day.reduce((t, o) => t + o.totalMinor, 0), orders: day.length };
    }),
    advanced: {
      topProducts: [...prodMap.values()].sort((a, b) => b.revenueMinor - a.revenueMinor).slice(0, 8),
      byCategory: [...catMap.values()].sort((a, b) => b.revenueMinor - a.revenueMinor),
      topCustomers: [...custMap.values()].sort((a, b) => b.spentMinor - a.spentMinor).slice(0, 8),
      profit: covered > 0 ? { profitMinor: covered - cost, revenueMinor: covered, costMinor: cost, coveragePct: revenue ? Math.round((covered / revenue) * 100) : 0 } : null,
    },
  };
}
