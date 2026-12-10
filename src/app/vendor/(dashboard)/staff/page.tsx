import { requireVendor } from "@/server/auth/vendor";
import { staffOverview } from "@/server/staff/service";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { formatLimit, withinLimit } from "@/lib/entitlements";
import { StaffView } from "./view";

export const metadata = { title: "Staff & roles" };

export default async function StaffPage() {
  const ctx = await requireVendor("staff.manage");
  const [{ users, roles }, ents] = await Promise.all([staffOverview(ctx.tenant.id), getTenantEntitlements(ctx.tenant.id)]);
  const seats = users.filter((u) => !u.isOwner && u.status !== "DISABLED").length;
  return (
    <StaffView
      meId={ctx.user.id}
      seatsLine={`${seats} of ${formatLimit(ents["staff.max"])} staff seats used.`}
      atLimit={!withinLimit(ents["staff.max"], seats)}
      granular={ents["permissions.granular"].enabled}
      canEdit={ctx.access === "full"}
      data={{
        users: users.map((u) => ({ id: u.id, name: u.name, email: u.email, isOwner: u.isOwner, status: u.status, roleId: u.roleId, roleName: u.role.name, lastLoginAt: u.lastLoginAt })),
        roles: roles.map((r) => ({ id: r.id, name: r.name, key: r.key, isSystem: r.isSystem, permissions: r.permissions, memberCount: r._count.users })),
      }}
    />
  );
}
