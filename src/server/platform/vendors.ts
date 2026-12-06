import "server-only";
import { z } from "zod";
import { Prisma, type TenantStatus } from "@prisma/client";
import { db } from "../db";
import { Errors } from "../errors";
import { audit, type Actor } from "../audit";
import { env, subdomainHost, storeUrl } from "../env";
import { checkSubdomainAvailability, createPrimarySubdomain } from "../tenancy/domains";
import { createLicense, transitionLicense } from "../licensing/service";
import { issueToken } from "../auth/tokens";
import { notify } from "../notifications/service";
import { revokeAllSessions } from "../auth/session";
import { DEFAULT_ROLES } from "@/lib/permissions";
import { getTemplate, templateForCategory } from "@/lib/themes/templates";
import { subdomainFromBusinessName } from "@/lib/slug";

export const createVendorSchema = z.object({
  businessName: z.string().trim().min(2, "Enter the business name").max(120),
  ownerName: z.string().trim().min(2, "Enter the owner's name").max(120),
  businessEmail: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  country: z.string().trim().length(2).default("NG"),
  state: z.string().trim().max(60).optional().or(z.literal("")),
  city: z.string().trim().max(60).optional().or(z.literal("")),
  address: z.string().trim().max(240).optional().or(z.literal("")),
  planId: z.string().uuid("Choose a plan"),
  subdomain: z.string().trim().toLowerCase().min(1, "Enter a subdomain"),
  status: z.enum(["PENDING", "ACTIVE"]).default("ACTIVE"),
  logoUrl: z.string().trim().url().optional().or(z.literal("")),
  currency: z.string().length(3).default("NGN"),
  timezone: z.string().default("Africa/Lagos"),
  sendInvitation: z.boolean().default(true),
});

export type CreateVendorInput = z.input<typeof createVendorSchema>;

export async function createVendor(raw: CreateVendorInput, actor: Actor & { type: "platform_user" }) {
  const input = createVendorSchema.parse(raw);
  const label = input.subdomain || subdomainFromBusinessName(input.businessName);
  const avail = await checkSubdomainAvailability(label, { city: input.city });
  if (!avail.available) throw Errors.validation(avail.reason ?? "Subdomain unavailable", { fields: { subdomain: avail.reason ?? "Unavailable" } });

  const emailTaken = await db.vendorUser.findUnique({ where: { email: input.businessEmail } });
  if (emailTaken) throw Errors.validation("A vendor account already uses this email", { fields: { businessEmail: "Already in use by another vendor account" } });

  const plan = await db.subscriptionPlan.findUnique({ where: { id: input.planId }, include: { prices: true } });
  if (!plan || !plan.isActive) throw Errors.validation("Choose an active plan", { fields: { planId: "Plan unavailable" } });
  const trialDays = plan.trialDays > 0 ? plan.trialDays : 0;
  const price = plan.prices.find((p) => p.interval === "MONTHLY") ?? plan.prices[0];

  const templateKey = templateForCategory(input.category);
  const template = getTemplate(templateKey);

  try {
    const result = await db.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          businessName: input.businessName,
          slug: label,
          ownerName: input.ownerName,
          businessEmail: input.businessEmail,
          phone: input.phone || null,
          category: input.category,
          description: input.description || null,
          country: input.country,
          state: input.state || null,
          city: input.city || null,
          address: input.address || null,
          logoUrl: input.logoUrl || null,
          currency: input.currency,
          timezone: input.timezone,
          status: input.status as TenantStatus,
          approvedAt: input.status === "ACTIVE" ? new Date() : null,
          createdById: actor.id,
        },
      });
      await createPrimarySubdomain(tx, tenant.id, label);

      const roles = await Promise.all(
        DEFAULT_ROLES.map((r) => tx.vendorRole.create({ data: { tenantId: tenant.id, key: r.key, name: r.name, permissions: r.permissions, isSystem: true } })),
      );
      const ownerRole = roles.find((r) => r.key === "owner")!;
      const owner = await tx.vendorUser.create({
        data: { tenantId: tenant.id, email: input.businessEmail, name: input.ownerName, phone: input.phone || null, roleId: ownerRole.id, isOwner: true, status: "INVITED" },
      });

      await tx.inventoryLocation.create({ data: { tenantId: tenant.id, name: "Main location", isDefault: true } });

      const store = await tx.store.create({
        data: {
          tenantId: tenant.id,
          name: input.businessName,
          description: input.description || null,
          logoUrl: input.logoUrl || null,
          contactEmail: input.businessEmail,
          contactPhone: input.phone || null,
          address: input.address || null,
          city: input.city || null,
          state: input.state || null,
          country: input.country,
          currency: input.currency,
          timezone: input.timezone,
          taxRateBps: 0,
          seoTitle: input.businessName,
          seoDescription: input.description?.slice(0, 160) || null,
        },
      });
      const theme = await tx.storeTheme.create({
        data: {
          tenantId: tenant.id,
          templateKey,
          name: template.name,
          draftConfig: template.config as unknown as Prisma.InputJsonValue,
          publishedConfig: template.config as unknown as Prisma.InputJsonValue,
          publishedAt: new Date(),
        },
      });
      await tx.storeThemeVersion.create({ data: { themeId: theme.id, tenantId: tenant.id, version: 1, config: template.config as unknown as Prisma.InputJsonValue } });
      await tx.store.update({ where: { id: store.id }, data: { activeThemeId: theme.id } });

      await tx.deliveryMethod.createMany({
        data: [
          { tenantId: tenant.id, name: "Home delivery", type: "DELIVERY", description: "Delivered to your address", sortOrder: 0 },
          { tenantId: tenant.id, name: "Store pickup", type: "PICKUP", description: "Collect from our store", pickupAddress: input.address || null, sortOrder: 1 },
        ],
      });

      await createLicense(tx, tenant.id, { planId: plan.id, trialDays });
      await tx.subscription.create({
        data: {
          tenantId: tenant.id,
          planId: plan.id,
          interval: price?.interval ?? "MONTHLY",
          amountMinor: price?.amountMinor ?? 0,
          currency: plan.currency,
          status: trialDays > 0 ? "TRIALING" : "PENDING_PAYMENT",
          currentPeriodStart: trialDays > 0 ? new Date() : null,
          currentPeriodEnd: trialDays > 0 ? new Date(Date.now() + trialDays * 86_400_000) : null,
        },
      });

      const invitation = await issueToken({ purpose: "VENDOR_INVITATION", realm: "VENDOR", subjectId: owner.id, tenantId: tenant.id }, tx);

      await audit(
        { actor, tenantId: tenant.id, action: "vendor.created", entityType: "Tenant", entityId: tenant.id, summary: `Created vendor ${tenant.businessName} at ${subdomainHost(label)}`, metadata: { planId: plan.id, templateKey } },
        tx,
      );
      return { tenant, owner, invitation };
    });

    const invitationUrl = `${env().APP_URL}/vendor/accept-invitation?token=${result.invitation.token}`;
    let emailDelivered = false;
    if (input.sendInvitation) {
      const res = await notify({
        template: "vendor_invitation",
        to: result.owner.email,
        tenantId: result.tenant.id,
        vars: { ownerName: result.owner.name, storeName: result.tenant.businessName, storeUrl: storeUrl(subdomainHost(label)), expiresHours: result.invitation.expiresHours },
        cta: { label: "Activate your account", url: invitationUrl },
      });
      emailDelivered = res.delivered;
    }
    return { tenant: result.tenant, invitationUrl, emailDelivered };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw Errors.conflict("That subdomain or email was just taken. Please choose another.");
    }
    throw e;
  }
}

export const updateVendorSchema = createVendorSchema
  .pick({ businessName: true, ownerName: true, businessEmail: true, phone: true, category: true, description: true, state: true, city: true, address: true, currency: true, timezone: true, logoUrl: true })
  .partial();

export async function updateVendor(tenantId: string, raw: z.input<typeof updateVendorSchema>, actor: Actor) {
  const input = updateVendorSchema.parse(raw);
  const tenant = await db.tenant.update({
    where: { id: tenantId },
    data: {
      ...input,
      phone: input.phone === "" ? null : input.phone,
      description: input.description === "" ? null : input.description,
      logoUrl: input.logoUrl === "" ? null : input.logoUrl,
    },
  });
  await audit({ actor, tenantId, action: "vendor.updated", entityType: "Tenant", entityId: tenantId, summary: "Vendor details updated", metadata: { fields: Object.keys(input) } });
  return tenant;
}

export type VendorStatusAction = "approve" | "suspend" | "reactivate" | "deactivate";

export async function changeVendorStatus(tenantId: string, action: VendorStatusAction, reason: string | null, actor: Actor & { type: "platform_user" }) {
  const tenant = await db.tenant.findUnique({ where: { id: tenantId }, include: { license: true, subscriptions: { orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!tenant) throw Errors.notFound("Vendor");
  if ((action === "suspend" || action === "deactivate") && !reason?.trim()) throw Errors.validation("Please give a reason");

  const allowed: Record<VendorStatusAction, TenantStatus[]> = {
    approve: ["PENDING"],
    suspend: ["ACTIVE", "PENDING"],
    reactivate: ["SUSPENDED", "DEACTIVATED"],
    deactivate: ["ACTIVE", "PENDING", "SUSPENDED"],
  };
  if (!allowed[action].includes(tenant.status)) throw Errors.conflict(`Cannot ${action} a vendor that is ${tenant.status.toLowerCase()}`);

  const next: TenantStatus = action === "approve" || action === "reactivate" ? "ACTIVE" : action === "suspend" ? "SUSPENDED" : "DEACTIVATED";

  await db.$transaction(async (tx) => {
    await tx.tenant.update({
      where: { id: tenantId },
      data: {
        status: next,
        statusReason: reason,
        approvedAt: action === "approve" ? new Date() : undefined,
        suspendedAt: action === "suspend" ? new Date() : action === "reactivate" ? null : undefined,
      },
    });
    if (tenant.license) {
      if (action === "suspend" || action === "deactivate") {
        await transitionLicense(tx, tenant.license.id, {
          status: action === "suspend" ? "SUSPENDED" : "CANCELLED",
          reason: reason ?? action,
          suspendedReason: reason,
          actor: { type: "platform_user", id: actor.id },
        });
      } else if (action === "reactivate" && (tenant.license.status === "SUSPENDED" || tenant.license.status === "CANCELLED")) {
        const sub = tenant.subscriptions[0];
        const status = sub?.status === "TRIALING" ? "TRIAL" : sub?.status === "ACTIVE" ? "ACTIVE" : "EXPIRED";
        await transitionLicense(tx, tenant.license.id, { status, reason: "Vendor reactivated", suspendedReason: null, actor: { type: "platform_user", id: actor.id } });
      }
    }
    await audit({ actor, tenantId, action: `vendor.${action}`, entityType: "Tenant", entityId: tenantId, summary: `Vendor ${action}d${reason ? `: ${reason}` : ""}` }, tx);
  });

  if (action === "suspend" || action === "deactivate") {
    const users = await db.vendorUser.findMany({ where: { tenantId }, select: { id: true } });
    await Promise.all(users.map((u) => revokeAllSessions("VENDOR", u.id)));
  }
}

/** Re-send the owner invitation (if not yet accepted) or send a secure password-reset link. Never reveals passwords. */
export async function resetVendorAccess(tenantId: string, actor: Actor & { type: "platform_user" }) {
  const owner = await db.vendorUser.findFirst({ where: { tenantId, isOwner: true }, include: { tenant: true } });
  if (!owner) throw Errors.notFound("Store owner");
  const purpose = owner.status === "INVITED" ? "VENDOR_INVITATION" : "PASSWORD_RESET";
  const { token, expiresHours } = await issueToken({ purpose, realm: "VENDOR", subjectId: owner.id, tenantId });
  const url =
    purpose === "VENDOR_INVITATION"
      ? `${env().APP_URL}/vendor/accept-invitation?token=${token}`
      : `${env().APP_URL}/vendor/reset-password?token=${token}`;
  if (purpose === "PASSWORD_RESET") await revokeAllSessions("VENDOR", owner.id);
  const res = await notify({
    template: purpose === "VENDOR_INVITATION" ? "vendor_invitation" : "password_reset",
    to: owner.email,
    tenantId,
    vars: { ownerName: owner.name, name: owner.name, storeName: owner.tenant.businessName, storeUrl: storeUrl(subdomainHost(owner.tenant.slug)), expiresHours },
    cta: { label: purpose === "VENDOR_INVITATION" ? "Activate your account" : "Reset password", url },
  });
  await audit({ actor, tenantId, action: purpose === "VENDOR_INVITATION" ? "vendor.invitation_resent" : "vendor.access_reset", entityType: "VendorUser", entityId: owner.id });
  return { url, delivered: res.delivered, kind: purpose };
}

export async function getVendorDetail(tenantId: string) {
  const tenant = await db.tenant.findFirst({
    where: { id: tenantId, deletedAt: null },
    include: {
      domains: { orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }] },
      license: { include: { events: { orderBy: { createdAt: "desc" }, take: 15 } } },
      subscriptions: { orderBy: { createdAt: "desc" }, take: 5, include: { plan: { select: { name: true } } } },
      store: { select: { isOnline: true, name: true } },
      vendorUsers: { where: { isOwner: true }, select: { id: true, name: true, email: true, status: true, lastLoginAt: true } },
      _count: { select: { products: true, orders: true, vendorUsers: true } },
    },
  });
  if (!tenant) return null;
  const [transactions, activity, plan, gmv, customers] = await Promise.all([
    db.subscriptionTransaction.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" }, take: 10 }),
    db.auditLog.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" }, take: 15 }),
    tenant.license?.planId ? db.subscriptionPlan.findUnique({ where: { id: tenant.license.planId }, select: { id: true, name: true } }) : null,
    db.order.aggregate({ where: { tenantId, paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED"] } }, _sum: { totalMinor: true } }),
    db.customerStoreMembership.count({ where: { tenantId } }),
  ]);
  return { tenant, owner: tenant.vendorUsers[0] ?? null, transactions, activity, plan, gmvMinor: gmv._sum.totalMinor ?? 0, customers };
}

export async function listVendors(q: { search?: string; status?: string; category?: string; plan?: string; page?: number; pageSize?: number }) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = Math.min(100, q.pageSize ?? 20);
  const where: Prisma.TenantWhereInput = {
    deletedAt: null,
    ...(q.status && q.status !== "all" ? { status: q.status as TenantStatus } : {}),
    ...(q.category && q.category !== "all" ? { category: q.category } : {}),
    ...(q.plan && q.plan !== "all" ? { license: { planId: q.plan } } : {}),
    ...(q.search
      ? {
          OR: [
            { businessName: { contains: q.search, mode: "insensitive" } },
            { businessEmail: { contains: q.search, mode: "insensitive" } },
            { slug: { contains: q.search.toLowerCase() } },
            { ownerName: { contains: q.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.tenant.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        license: true,
        domains: { where: { isPrimary: true } },
        _count: { select: { products: true, orders: true } },
      },
    }),
    db.tenant.count({ where }),
  ]);
  const planIds = [...new Set(rows.map((r) => r.license?.planId).filter(Boolean))] as string[];
  const plans = await db.subscriptionPlan.findMany({ where: { id: { in: planIds } }, select: { id: true, name: true } });
  const planName = new Map(plans.map((p) => [p.id, p.name]));
  return {
    rows: rows.map((r) => ({ ...r, planName: r.license?.planId ? (planName.get(r.license.planId) ?? null) : null })),
    total,
    page,
    pageSize,
  };
}
