import { requireVendor } from "@/server/auth/vendor";
import { staffOverview } from "@/server/staff/service";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { formatLimit, withinLimit } from "@/lib/entitlements";
import { VENDOR_PERMISSIONS, type VendorPermission } from "@/lib/permissions";
import { formatDateTime, pluralize } from "@/lib/utils";
import { Avatar, Badge, Card, CardHeader, Notice, PageHeader } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { InviteDialog, MemberMenu, RoleDialog } from "./controls";

export const metadata = { title: "Staff & roles" };

export default async function StaffPage() {
  const ctx = await requireVendor("staff.manage");
  const [{ users, roles }, ents] = await Promise.all([staffOverview(ctx.tenant.id), getTenantEntitlements(ctx.tenant.id)]);
  const seats = users.filter((u) => !u.isOwner && u.status !== "DISABLED").length;
  const atLimit = !withinLimit(ents["staff.max"], seats);
  const granular = ents["permissions.granular"].enabled;
  const canEdit = ctx.access === "full";
  const roleList = roles.map((r) => ({ id: r.id, name: r.name, key: r.key }));

  return (
    <>
      <PageHeader
        title="Staff & roles"
        description={`${seats} of ${formatLimit(ents["staff.max"])} staff seats used.`}
        actions={canEdit ? <InviteDialog roles={roleList} atLimit={atLimit} /> : undefined}
      />
      {atLimit && (
        <Notice tone="brand" className="mb-6" title="You've used all your staff seats">
          Disable or remove someone, or upgrade your plan to add more team members.
        </Notice>
      )}
      <Card>
        <Table>
          <THead>
            <tr>
              <TH>Team member</TH>
              <TH>Role</TH>
              <TH>Status</TH>
              <TH>Last sign-in</TH>
              {canEdit && <TH className="text-right">Actions</TH>}
            </tr>
          </THead>
          <tbody>
            {users.map((u) => (
              <TR key={u.id}>
                <TD>
                  <div className="flex items-center gap-3">
                    <Avatar name={u.name} size={32} />
                    <div className="min-w-0">
                      <div className="font-medium text-ink">
                        {u.name} {u.id === ctx.user.id && <span className="font-normal text-muted">(you)</span>}
                      </div>
                      <div className="truncate text-xs text-muted">{u.email}</div>
                    </div>
                  </div>
                </TD>
                <TD>{u.isOwner ? <Badge tone="brand">Store owner</Badge> : u.role.name}</TD>
                <TD>
                  {u.status === "ACTIVE" ? <Badge tone="success">Active</Badge> : u.status === "INVITED" ? <Badge tone="warning">Invited</Badge> : <Badge>Disabled</Badge>}
                </TD>
                <TD className="whitespace-nowrap text-muted">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}</TD>
                {canEdit && (
                  <TD className="text-right">
                    {!u.isOwner && u.id !== ctx.user.id && <MemberMenu userId={u.id} name={u.name} roleId={u.roleId} status={u.status} roles={roleList} />}
                  </TD>
                )}
              </TR>
            ))}
          </tbody>
        </Table>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Roles" description={granular ? "Built-in roles plus your own custom roles." : "Custom roles need a plan with granular permissions."} actions={canEdit ? <RoleDialog allowed={granular} /> : undefined} />
        <ul className="divide-y divide-line">
          {roles.map((r) => (
            <li key={r.id} className="flex items-start gap-4 px-5 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-medium text-ink">
                  {r.name}
                  {r.isSystem ? <Badge>Built-in</Badge> : <Badge tone="progress">Custom</Badge>}
                  <span className="text-xs font-normal text-muted">{pluralize(r._count.users, "member")}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {r.permissions.map((p) => (
                    <span key={p} className="rounded bg-surface-2 px-1.5 py-0.5 text-[11px] text-ink-2">
                      {VENDOR_PERMISSIONS[p as VendorPermission] ?? p}
                    </span>
                  ))}
                </div>
              </div>
              {canEdit && !r.isSystem && <RoleDialog role={{ id: r.id, name: r.name, permissions: r.permissions }} allowed={granular} />}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
