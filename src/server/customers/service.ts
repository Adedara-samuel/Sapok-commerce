import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { Errors } from "../errors";
import { audit, type Actor } from "../audit";

/**
 * Vendor view of customers. Always scoped through CustomerStoreMembership for
 * the vendor's tenant — a vendor can never list or open another store's shoppers.
 */
export async function listCustomers(tenantId: string, q: { search?: string; sort?: string; page?: number; pageSize?: number }) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = Math.min(100, q.pageSize ?? 20);
  const where: Prisma.CustomerStoreMembershipWhereInput = {
    tenantId,
    ...(q.search
      ? { customer: { OR: [{ name: { contains: q.search, mode: "insensitive" } }, { email: { contains: q.search, mode: "insensitive" } }, { phone: { contains: q.search } }] } }
      : {}),
  };
  const [memberships, total] = await Promise.all([
    db.customerStoreMembership.findMany({
      where,
      orderBy: q.sort === "recent-order" ? { lastOrderAt: { sort: "desc", nulls: "last" } } : { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { customer: { select: { id: true, name: true, email: true, phone: true } } },
    }),
    db.customerStoreMembership.count({ where }),
  ]);
  const ids = memberships.map((m) => m.customerId);
  const stats = ids.length
    ? await db.order.groupBy({
        by: ["customerId"],
        where: { tenantId, customerId: { in: ids }, paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED"] } },
        _count: { _all: true },
        _sum: { totalMinor: true },
        _max: { placedAt: true },
      })
    : [];
  return {
    rows: memberships.map((m) => {
      const s = stats.find((x) => x.customerId === m.customerId);
      return {
        id: m.customer.id,
        name: m.customer.name,
        email: m.customer.email,
        phone: m.customer.phone,
        joinedAt: m.createdAt,
        orders: s?._count._all ?? 0,
        spentMinor: s?._sum.totalMinor ?? 0,
        lastOrderAt: s?._max.placedAt ?? null,
        isBlocked: m.isBlocked,
        marketingOptIn: m.marketingOptIn,
      };
    }),
    total,
    page,
    pageSize,
  };
}

export async function getCustomerForVendor(tenantId: string, customerId: string) {
  const membership = await db.customerStoreMembership.findUnique({
    where: { tenantId_customerId: { tenantId, customerId } },
    include: { customer: { include: { addresses: { orderBy: { isDefault: "desc" } } } } },
  });
  if (!membership) return null;
  const orders = await db.order.findMany({ where: { tenantId, customerId }, orderBy: { placedAt: "desc" }, take: 50, include: { _count: { select: { items: true } } } });
  const paid = orders.filter((o) => o.paymentStatus === "PAID" || o.paymentStatus === "PARTIALLY_REFUNDED");
  // Addresses are shown only when used for an order at this store (data minimisation).
  const usedAddressKeys = new Set(orders.map((o) => JSON.stringify(o.shippingAddress ?? null)));
  return {
    membership,
    customer: {
      id: membership.customer.id,
      name: membership.customer.name,
      email: membership.customer.email,
      phone: membership.customer.phone,
    },
    addresses: orders
      .map((o) => o.shippingAddress as Record<string, string> | null)
      .filter((a, i, arr): a is Record<string, string> => !!a && arr.findIndex((b) => JSON.stringify(b) === JSON.stringify(a)) === i),
    orders,
    stats: {
      orders: paid.length,
      spentMinor: paid.reduce((s, o) => s + o.totalMinor, 0),
      averageMinor: paid.length ? Math.round(paid.reduce((s, o) => s + o.totalMinor, 0) / paid.length) : 0,
      lastOrderAt: orders[0]?.placedAt ?? null,
    },
    _usedAddressCount: usedAddressKeys.size,
  };
}

export async function setCustomerBlocked(tenantId: string, customerId: string, blocked: boolean, actor: Actor) {
  const res = await db.customerStoreMembership.updateMany({ where: { tenantId, customerId }, data: { isBlocked: blocked } });
  if (!res.count) throw Errors.notFound("Customer");
  await audit({ actor, tenantId, action: blocked ? "customer.blocked" : "customer.unblocked", entityType: "Customer", entityId: customerId });
}

export async function setCustomerNote(tenantId: string, customerId: string, notes: string, actor: Actor) {
  const res = await db.customerStoreMembership.updateMany({ where: { tenantId, customerId }, data: { notes: notes.slice(0, 2000) } });
  if (!res.count) throw Errors.notFound("Customer");
  await audit({ actor, tenantId, action: "customer.note", entityType: "Customer", entityId: customerId });
}
