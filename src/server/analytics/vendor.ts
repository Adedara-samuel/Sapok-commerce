import "server-only";
import { db } from "../db";

/** Vendor dashboard metrics — computed from the tenant's own records only. */
export async function vendorDashboard(tenantId: string, days = 30) {
  const since = new Date(Date.now() - days * 86_400_000);
  const prevSince = new Date(since.getTime() - days * 86_400_000);
  const paid = { in: ["PAID", "PARTIALLY_REFUNDED"] as ("PAID" | "PARTIALLY_REFUNDED")[] };

  const [salesNow, salesPrev, statusCounts, productCount, customerCount, recentOrders, topItems, lowStock, daily] = await Promise.all([
    db.order.aggregate({ where: { tenantId, paymentStatus: paid, placedAt: { gte: since } }, _sum: { totalMinor: true }, _count: { _all: true }, _avg: { totalMinor: true } }),
    db.order.aggregate({ where: { tenantId, paymentStatus: paid, placedAt: { gte: prevSince, lt: since } }, _sum: { totalMinor: true }, _count: { _all: true } }),
    db.order.groupBy({ by: ["status"], where: { tenantId }, _count: { _all: true } }),
    db.product.count({ where: { tenantId, deletedAt: null, status: { not: "ARCHIVED" } } }),
    db.customerStoreMembership.count({ where: { tenantId } }),
    db.order.findMany({ where: { tenantId }, orderBy: { placedAt: "desc" }, take: 6, include: { customer: { select: { name: true } } } }),
    db.orderItem.groupBy({
      by: ["productId", "productName"],
      where: { tenantId, order: { paymentStatus: paid, placedAt: { gte: since } } },
      _sum: { quantity: true, lineTotalMinor: true },
      orderBy: { _sum: { lineTotalMinor: "desc" } },
      take: 5,
    }),
    db.$queryRaw<{ variantId: string; productName: string; title: string; available: number; threshold: number }[]>`
      SELECT v.id as "variantId", p.name as "productName", v.title, (l."onHand" - l.reserved)::int as available, v."lowStockThreshold" as threshold
      FROM "ProductVariant" v JOIN "Product" p ON p.id = v."productId" JOIN "InventoryLevel" l ON l."variantId" = v.id
      WHERE v."tenantId" = ${tenantId}::uuid AND v."trackInventory" = true AND p."deletedAt" IS NULL AND p.status = 'ACTIVE'
        AND (l."onHand" - l.reserved) <= v."lowStockThreshold"
      ORDER BY available ASC LIMIT 8`,
    db.$queryRaw<{ day: Date; revenue: bigint; orders: bigint }[]>`
      SELECT date_trunc('day', "placedAt") as day, COALESCE(SUM("totalMinor"),0)::bigint as revenue, COUNT(*)::bigint as orders
      FROM "Order" WHERE "tenantId" = ${tenantId}::uuid AND "paymentStatus" IN ('PAID','PARTIALLY_REFUNDED') AND "placedAt" >= ${since}
      GROUP BY 1 ORDER BY 1`,
  ]);

  const counts = Object.fromEntries(statusCounts.map((s) => [s.status, s._count._all])) as Record<string, number>;
  const series: { date: string; revenue: number; orders: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    const row = daily.find((r) => new Date(r.day).toISOString().slice(0, 10) === key);
    series.push({ date: key, revenue: Number(row?.revenue ?? 0), orders: Number(row?.orders ?? 0) });
  }
  const pct = (a: number, b: number) => (b === 0 ? (a > 0 ? null : 0) : Math.round(((a - b) / b) * 1000) / 10);

  return {
    totalSalesMinor: salesNow._sum.totalMinor ?? 0,
    salesChangePct: pct(salesNow._sum.totalMinor ?? 0, salesPrev._sum.totalMinor ?? 0),
    paidOrders: salesNow._count._all,
    ordersChangePct: pct(salesNow._count._all, salesPrev._count._all),
    averageOrderMinor: Math.round(salesNow._avg.totalMinor ?? 0),
    totalOrders: Object.values(counts).reduce((a, b) => a + b, 0),
    pendingOrders: (counts.CONFIRMED ?? 0) + (counts.PROCESSING ?? 0) + (counts.PACKAGED ?? 0) + (counts.READY_FOR_PICKUP ?? 0),
    awaitingPayment: counts.PENDING_PAYMENT ?? 0,
    inDelivery: (counts.DISPATCHED ?? 0) + (counts.IN_TRANSIT ?? 0),
    completedOrders: counts.DELIVERED ?? 0,
    cancelledOrders: (counts.CANCELLED ?? 0) + (counts.REJECTED ?? 0),
    productCount,
    customerCount,
    lowStock: lowStock.map((l) => ({ ...l, available: Number(l.available) })),
    topProducts: topItems.map((t) => ({ productId: t.productId, name: t.productName, units: t._sum.quantity ?? 0, revenueMinor: t._sum.lineTotalMinor ?? 0 })),
    recentOrders,
    series,
  };
}
