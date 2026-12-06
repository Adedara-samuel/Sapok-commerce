import "server-only";
import { z } from "zod";
import { db } from "../db";
import { env } from "../env";
import { Errors } from "../errors";
import { audit } from "../audit";
import type { VendorCtx } from "../auth/vendor";
import { requireCapacity, requireFeature } from "../entitlements/service";
import { issueToken } from "../auth/tokens";
import { notify } from "../notifications/service";
import { revokeAllSessions } from "../auth/session";
import { ALL_PERMISSIONS } from "@/lib/permissions";

export const inviteInput = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  roleId: z.string().uuid(),
});

export async function inviteStaff(ctx: VendorCtx, raw: z.input<typeof inviteInput>) {
  const input = inviteInput.parse(raw);
  const tenantId = ctx.tenant.id;
  await requireCapacity(tenantId, "staff.max");
  const role = await db.vendorRole.findFirst({ where: { id: input.roleId, tenantId } });
  if (!role) throw Errors.validation("Choose a role");
  if (role.key === "owner") throw Errors.validation("There can only be one store owner");
  if (await db.vendorUser.findUnique({ where: { email: input.email } })) throw Errors.validation("This email already has a SAPOK COMMERCE vendor account", { fields: { email: "Already in use" } });
  const user = await db.vendorUser.create({ data: { tenantId, email: input.email, name: input.name, roleId: role.id, status: "INVITED" } });
  const { token, expiresHours } = await issueToken({ purpose: "STAFF_INVITATION", realm: "VENDOR", subjectId: user.id, tenantId });
  const url = `${env().APP_URL}/vendor/accept-invitation?token=${token}`;
  const res = await notify({
    template: "staff_invitation",
    to: user.email,
    tenantId,
    vars: { name: user.name, inviter: ctx.user.name, storeName: ctx.tenant.businessName, roleName: role.name, expiresHours },
    cta: { label: "Accept invitation", url },
  });
  await audit({ actor: { type: "vendor_user", id: ctx.user.id, tenantId }, action: "staff.invited", entityType: "VendorUser", entityId: user.id, summary: `${user.email} as ${role.name}` });
  return { url, delivered: res.delivered };
}

export async function updateStaff(ctx: VendorCtx, userId: string, input: { roleId?: string; status?: "ACTIVE" | "DISABLED" }) {
  const tenantId = ctx.tenant.id;
  const user = await db.vendorUser.findFirst({ where: { id: userId, tenantId } });
  if (!user) throw Errors.notFound("Team member");
  if (user.isOwner) throw Errors.forbidden("The store owner's access cannot be changed here");
  if (user.id === ctx.user.id) throw Errors.forbidden("You cannot change your own access");
  if (input.roleId) {
    const role = await db.vendorRole.findFirst({ where: { id: input.roleId, tenantId } });
    if (!role || role.key === "owner") throw Errors.validation("Choose a valid role");
  }
  if (input.status === "ACTIVE" && user.status === "DISABLED") await requireCapacity(tenantId, "staff.max");
  await db.vendorUser.update({ where: { id: userId }, data: { ...(input.roleId ? { roleId: input.roleId } : {}), ...(input.status && user.status !== "INVITED" ? { status: input.status } : {}) } });
  if (input.status === "DISABLED") await revokeAllSessions("VENDOR", userId);
  await audit({ actor: { type: "vendor_user", id: ctx.user.id, tenantId }, action: "staff.updated", entityType: "VendorUser", entityId: userId, metadata: input });
}

export async function removeStaff(ctx: VendorCtx, userId: string) {
  const tenantId = ctx.tenant.id;
  const user = await db.vendorUser.findFirst({ where: { id: userId, tenantId } });
  if (!user) throw Errors.notFound("Team member");
  if (user.isOwner || user.id === ctx.user.id) throw Errors.forbidden("This account cannot be removed");
  await revokeAllSessions("VENDOR", userId);
  await db.vendorUser.delete({ where: { id: userId } });
  await audit({ actor: { type: "vendor_user", id: ctx.user.id, tenantId }, action: "staff.removed", entityType: "VendorUser", entityId: userId, summary: user.email });
}

export const roleInput = z.object({
  name: z.string().trim().min(2).max(60),
  permissions: z.array(z.enum(ALL_PERMISSIONS as [string, ...string[]])).min(1, "Choose at least one permission"),
});

/** Custom roles require the granular-permissions entitlement; system roles are read-only. */
export async function saveRole(ctx: VendorCtx, id: string | null, raw: z.input<typeof roleInput>) {
  const tenantId = ctx.tenant.id;
  await requireFeature(tenantId, "permissions.granular");
  const r = roleInput.parse(raw);
  if (id) {
    const role = await db.vendorRole.findFirst({ where: { id, tenantId } });
    if (!role) throw Errors.notFound("Role");
    if (role.isSystem) throw Errors.forbidden("Built-in roles cannot be edited. Create a custom role instead.");
    await db.vendorRole.update({ where: { id }, data: { name: r.name, permissions: r.permissions.filter((p) => p !== "billing.manage") } });
  } else {
    const key = `custom-${Date.now().toString(36)}`;
    await db.vendorRole.create({ data: { tenantId, key, name: r.name, permissions: r.permissions.filter((p) => p !== "billing.manage") } });
  }
  await audit({ actor: { type: "vendor_user", id: ctx.user.id, tenantId }, action: id ? "role.updated" : "role.created", entityType: "VendorRole", entityId: id, summary: r.name });
}

export async function staffOverview(tenantId: string) {
  const [users, roles] = await Promise.all([
    db.vendorUser.findMany({ where: { tenantId }, orderBy: [{ isOwner: "desc" }, { createdAt: "asc" }], include: { role: true } }),
    db.vendorRole.findMany({ where: { tenantId }, orderBy: [{ isSystem: "desc" }, { name: "asc" }], include: { _count: { select: { users: true } } } }),
  ]);
  return { users, roles };
}
