import "server-only";
import { db } from "../db";
import { dayKeys } from "@/lib/range";

const PAID = ["PAID", "PARTIALLY_REFUNDED"] as const;

/** Vendor reports for a date range. All figures come from the tenant's own paid orders. */
export async function vendorReports(tenantId: string, range: { from: Date; to: Date }, opts: { advanced: boolean }) {
  const where = { tenantId, paymentStatus: { in: [...PAID] }, paidAt: { gte: range.from, lte: range.to } };
  const [totals, refunds, daily] = await Promise.all([
    db.order.aggregate({ where, _sum: { totalMinor: true, discountMinor: true, shippingMinor: true, taxMinor: true, subtotalMinor: true }, _count: { _all: true } }),
    db.refund.aggregate({ where: { tenantId, status: { in: ["COMPLETED", "MANUAL", "PROCESSING"] }, createdAt: { gte: range.from, lte: range.to } }, _sum: { amountMinor: true } }),
    db.$queryRaw<{ day: Date; revenue: bigint; orders: bigint }[]>`
      SELECT date_trunc('day', "paidAt") as day, SUM("totalMinor")::bigint as revenue, COUNT(*)::bigint as orders
      FROM "Order" WHERE "tenantId" = ${tenantId}::uuid AND "paymentStatus" IN ('PAID','PARTIALLY_REFUNDED')
        AND "paidAt" BETWEEN ${range.from} AND ${range.to} GROUP BY 1 ORDER BY 1`,
  ]);
  const byDay = new Map(daily.map((d) => [new Date(d.day).toISOString().slice(0, 10), { revenue: Number(d.revenue), orders: Number(d.orders) }]));
  const series = dayKeys(range.from, range.to).map((date) => ({ date, revenue: byDay.get(date)?.revenue ?? 0, orders: byDay.get(date)?.orders ?? 0 }));

  const base = {
    grossMinor: totals._sum.totalMinor ?? 0,
    orders: totals._count._all,
    averageMinor: totals._count._all ? Math.round((totals._sum.totalMinor ?? 0) / totals._count._all) : 0,
    discountMinor: totals._sum.discountMinor ?? 0,
    shippingMinor: totals._sum.shippingMinor ?? 0,
    taxMinor: totals._sum.taxMinor ?? 0,
    refundedMinor: refunds._sum.amountMinor ?? 0,
    series,
  };
  if (!opts.advanced) return { ...base, advanced: null };

  const [topProducts, byCategory, topCustomers, costs] = await Promise.all([
    db.orderItem.groupBy({
      by: ["productId", "productName"],
      where: { tenantId, order: where },
      _sum: { quantity: true, lineTotalMinor: true },
      orderBy: { _sum: { lineTotalMinor: "desc" } },
      take: 10,
    }),
    db.$queryRaw<{ name: string | null; revenue: bigint; units: bigint }[]>`
      SELECT c.name, SUM(oi."lineTotalMinor")::bigint as revenue, SUM(oi.quantity)::bigint as units
      FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" LEFT JOIN "Product" p ON p.id = oi."productId" LEFT JOIN "Category" c ON c.id = p."categoryId"
      WHERE oi."tenantId" = ${tenantId}::uuid AND o."paymentStatus" IN ('PAID','PARTIALLY_REFUNDED') AND o."paidAt" BETWEEN ${range.from} AND ${range.to}
      GROUP BY c.name ORDER BY revenue DESC LIMIT 10`,
    db.order.groupBy({ by: ["customerId"], where, _sum: { totalMinor: true }, _count: { _all: true }, orderBy: { _sum: { totalMinor: "desc" } }, take: 10 }),
    db.$queryRaw<{ cost: bigint | null; covered: bigint }[]>`
      SELECT SUM(v."costMinor" * oi.quantity)::bigint as cost, SUM(oi."lineTotalMinor")::bigint as covered
      FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" JOIN "ProductVariant" v ON v.id = oi."variantId"
      WHERE oi."tenantId" = ${tenantId}::uuid AND o."paymentStatus" IN ('PAID','PARTIALLY_REFUNDED') AND o."paidAt" BETWEEN ${range.from} AND ${range.to}
        AND v."costMinor" IS NOT NULL`,
  ]);
  const customers = await db.customer.findMany({ where: { id: { in: topCustomers.map((c) => c.customerId) } }, select: { id: true, name: true, email: true } });
  const cost = Number(costs[0]?.cost ?? 0);
  const covered = Number(costs[0]?.covered ?? 0);
  return {
    ...base,
    advanced: {
      topProducts: topProducts.map((p) => ({ productId: p.productId, name: p.productName, units: p._sum.quantity ?? 0, revenueMinor: p._sum.lineTotalMinor ?? 0 })),
      byCategory: byCategory.map((c) => ({ name: c.name ?? "Uncategorised", revenueMinor: Number(c.revenue), units: Number(c.units) })),
      topCustomers: topCustomers.map((c) => {
        const cu = customers.find((x) => x.id === c.customerId);
        return { id: c.customerId, name: cu?.name ?? "Customer", email: cu?.email ?? "", orders: c._count._all, spentMinor: c._sum.totalMinor ?? 0 };
      }),
      /** Gross profit only for items whose variants have a cost recorded; coverage says how much of sales that is. */
      profit: covered > 0 ? { revenueMinor: covered, costMinor: cost, profitMinor: covered - cost, coveragePct: base.grossMinor ? Math.round((covered / base.grossMinor) * 100) : 0 } : null,
    },
  };
}
