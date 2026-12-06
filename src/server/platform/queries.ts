import "server-only";
import type { LicenseStatus, Prisma, TransactionStatus } from "@prisma/client";
import { db } from "../db";

type Page = { page?: number; pageSize?: number };
const paging = (q: Page, max = 100) => {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = Math.min(max, q.pageSize ?? 25);
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
};

export async function listLicenses(q: Page & { status?: string; plan?: string; search?: string; expiringDays?: number }) {
  const p = paging(q);
  const where: Prisma.LicenseWhereInput = {
    tenant: { deletedAt: null, ...(q.search ? { OR: [{ businessName: { contains: q.search, mode: "insensitive" } }, { slug: { contains: q.search.toLowerCase() } }] } : {}) },
    ...(q.status && q.status !== "all" ? { status: q.status as LicenseStatus } : {}),
    ...(q.plan && q.plan !== "all" ? { planId: q.plan } : {}),
    ...(q.expiringDays ? { expiresAt: { gt: new Date(), lte: new Date(Date.now() + q.expiringDays * 86_400_000) } } : {}),
  };
  const [rows, total, plans] = await Promise.all([
    db.license.findMany({
      where,
      orderBy: [{ expiresAt: { sort: "asc", nulls: "last" } }],
      skip: p.skip,
      take: p.take,
      include: { tenant: { select: { id: true, businessName: true, slug: true, status: true } } },
    }),
    db.license.count({ where }),
    db.subscriptionPlan.findMany({ select: { id: true, name: true } }),
  ]);
  const planName = new Map(plans.map((x) => [x.id, x.name]));
  return { rows: rows.map((r) => ({ ...r, planName: r.planId ? (planName.get(r.planId) ?? null) : null })), total, page: p.page, pageSize: p.pageSize, plans };
}

export async function listSubscriptionTransactions(q: Page & { status?: string; from?: Date; to?: Date; search?: string }) {
  const p = paging(q);
  const where: Prisma.SubscriptionTransactionWhereInput = {
    ...(q.status && q.status !== "all" ? { status: q.status as TransactionStatus } : {}),
    ...(q.from && q.to ? { createdAt: { gte: q.from, lte: q.to } } : {}),
    ...(q.search
      ? { OR: [{ reference: { contains: q.search, mode: "insensitive" } }, { receiptNumber: { contains: q.search, mode: "insensitive" } }, { tenant: { businessName: { contains: q.search, mode: "insensitive" } } }] }
      : {}),
  };
  const [rows, total, sums] = await Promise.all([
    db.subscriptionTransaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: p.skip,
      take: p.take,
      include: { tenant: { select: { id: true, businessName: true } }, subscription: { select: { interval: true, plan: { select: { name: true } } } } },
    }),
    db.subscriptionTransaction.count({ where }),
    db.subscriptionTransaction.groupBy({ by: ["status"], where, _sum: { amountMinor: true }, _count: { _all: true } }),
  ]);
  return { rows, total, page: p.page, pageSize: p.pageSize, sums };
}

export async function listAudit(q: Page & { tenantId?: string; actorType?: string; action?: string; from?: Date; to?: Date }) {
  const p = paging(q);
  const where: Prisma.AuditLogWhereInput = {
    ...(q.tenantId ? { tenantId: q.tenantId } : {}),
    ...(q.actorType && q.actorType !== "all" ? { actorType: q.actorType } : {}),
    ...(q.action ? { action: { contains: q.action, mode: "insensitive" } } : {}),
    ...(q.from && q.to ? { createdAt: { gte: q.from, lte: q.to } } : {}),
  };
  const [rows, total] = await Promise.all([db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: p.skip, take: p.take }), db.auditLog.count({ where })]);
  const tenantIds = [...new Set(rows.map((r) => r.tenantId).filter(Boolean))] as string[];
  const tenants = await db.tenant.findMany({ where: { id: { in: tenantIds } }, select: { id: true, businessName: true } });
  const tName = new Map(tenants.map((t) => [t.id, t.businessName]));
  return { rows: rows.map((r) => ({ ...r, tenantName: r.tenantId ? (tName.get(r.tenantId) ?? null) : null })), total, page: p.page, pageSize: p.pageSize };
}
