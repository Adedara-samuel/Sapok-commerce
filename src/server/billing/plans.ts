import "server-only";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "../db";
import { Errors } from "../errors";
import { audit, type Actor } from "../audit";
import { ENTITLEMENTS } from "@/lib/entitlements";
import { MAX_MINOR } from "@/lib/money";

const money = z.number().int().min(0).max(MAX_MINOR);

export const planInput = z.object({
  code: z.string().trim().toUpperCase().min(2).max(30).regex(/^[A-Z0-9_]+$/, "Uppercase letters, numbers and _"),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  isActive: z.boolean().default(true),
  isCustom: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(100).default(0),
  currency: z.string().length(3).default("NGN"),
  trialDays: z.number().int().min(0).max(90).default(0),
  setupFeeMinor: money.default(0),
  prices: z
    .array(
      z.object({
        interval: z.enum(["MONTHLY", "QUARTERLY", "ANNUAL"]),
        amountMinor: money,
        promoAmountMinor: money.nullable().optional(),
        promoEndsAt: z.coerce.date().nullable().optional(),
        isActive: z.boolean().default(true),
      }),
    )
    .min(1, "Add at least one price"),
  entitlements: z.array(z.object({ key: z.enum(ENTITLEMENTS.map((e) => e.key) as [string, ...string[]]), enabled: z.boolean(), limit: z.number().int().min(-1).max(10_000_000).nullable() })),
});

export async function savePlan(id: string | null, raw: z.input<typeof planInput>, actor: Actor) {
  const p = planInput.parse(raw);
  const intervals = p.prices.map((x) => x.interval);
  if (new Set(intervals).size !== intervals.length) throw Errors.validation("Each billing interval can only appear once");
  try {
    const plan = await db.$transaction(async (tx) => {
      const data = { code: p.code, name: p.name, description: p.description || null, isActive: p.isActive, isCustom: p.isCustom, sortOrder: p.sortOrder, currency: p.currency, trialDays: p.trialDays, setupFeeMinor: p.setupFeeMinor };
      const plan = id ? await tx.subscriptionPlan.update({ where: { id }, data }) : await tx.subscriptionPlan.create({ data });
      for (const price of p.prices) {
        await tx.planPrice.upsert({
          where: { planId_interval: { planId: plan.id, interval: price.interval } },
          create: { planId: plan.id, interval: price.interval, amountMinor: price.amountMinor, promoAmountMinor: price.promoAmountMinor ?? null, promoEndsAt: price.promoEndsAt ?? null, isActive: price.isActive },
          update: { amountMinor: price.amountMinor, promoAmountMinor: price.promoAmountMinor ?? null, promoEndsAt: price.promoEndsAt ?? null, isActive: price.isActive },
        });
      }
      await tx.planPrice.updateMany({ where: { planId: plan.id, interval: { notIn: intervals } }, data: { isActive: false } });
      for (const e of p.entitlements) {
        await tx.planEntitlement.upsert({
          where: { planId_key: { planId: plan.id, key: e.key } },
          create: { planId: plan.id, key: e.key, enabled: e.enabled, limit: e.limit },
          update: { enabled: e.enabled, limit: e.limit },
        });
      }
      await audit({ actor, action: id ? "plan.updated" : "plan.created", entityType: "SubscriptionPlan", entityId: plan.id, summary: `${p.name} (${p.code})` }, tx);
      return plan;
    });
    return plan;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw Errors.validation("A plan with this code already exists", { fields: { code: "Already exists" } });
    throw e;
  }
}

export async function setPlanActive(id: string, isActive: boolean, actor: Actor) {
  await db.subscriptionPlan.update({ where: { id }, data: { isActive } });
  await audit({ actor, action: isActive ? "plan.activated" : "plan.deactivated", entityType: "SubscriptionPlan", entityId: id });
}

export async function listPlans(opts: { activeOnly?: boolean; includeCustom?: boolean } = {}) {
  const plans = await db.subscriptionPlan.findMany({
    where: { ...(opts.activeOnly ? { isActive: true } : {}), ...(opts.includeCustom === false ? { isCustom: false } : {}) },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { prices: { orderBy: { interval: "asc" } }, entitlements: true },
  });
  const counts = await db.license.groupBy({ by: ["planId"], where: { status: { in: ["ACTIVE", "TRIAL", "GRACE_PERIOD"] } }, _count: { _all: true } });
  return plans.map((p) => ({ ...p, liveStores: counts.find((c) => c.planId === p.id)?._count._all ?? 0 }));
}
