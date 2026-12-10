"use client";

import * as React from "react";
import { Check, Copy, MoreHorizontal, Pencil, Plus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogClose, DialogContent, DialogTrigger, Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from "@/components/ui/overlay";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { Notice } from "@/components/ui/primitives";
import { useAction } from "@/components/app/use-action";
import { VENDOR_PERMISSIONS, type VendorPermission } from "@/lib/permissions";
import { useVendorActions } from "@/components/app/vendor-kit";

type Role = { id: string; name: string; key: string };

export function InviteDialog({ roles, atLimit }: { roles: Role[]; atLimit: boolean }) {
  const [open, setOpen] = React.useState(false);
  const assignable = roles.filter((r) => r.key !== "owner");
  const [f, setF] = React.useState({ name: "", email: "", roleId: assignable[0]?.id ?? "" });
  const [link, setLink] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const { run, pending, fields } = useAction(useVendorActions().inviteStaffAction, {
    success: false,
    onSuccess: (r) => {
      if (r.delivered) {
        toast.success(`Invitation sent to ${f.email}`);
        setOpen(false);
      } else setLink(r.url);
    },
  });
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setF({ name: "", email: "", roleId: assignable[0]?.id ?? "" }); setLink(null); setCopied(false); } }}>
      <DialogTrigger asChild>
        <Button disabled={atLimit}>
          <UserPlus /> Invite team member
        </Button>
      </DialogTrigger>
      <DialogContent
        title={link ? "Share the invitation link" : "Invite a team member"}
        description={link ? "We couldn't email the invitation. Send this one-time link privately; it expires in 72 hours." : "They'll get an email to set their own password."}
        footer={
          link ? (
            <DialogClose asChild>
              <Button>Done</Button>
            </DialogClose>
          ) : (
            <>
              <DialogClose asChild>
                <Button variant="secondary">Cancel</Button>
              </DialogClose>
              <Button loading={pending} onClick={() => run(f)}>
                Send invitation
              </Button>
            </>
          )
        }
      >
        {link ? (
          <div className="flex gap-2">
            <Input readOnly value={link} className="font-mono text-xs" aria-label="Invitation link" onFocus={(e) => e.currentTarget.select()} />
            <Button
              variant="secondary"
              onClick={async () => {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              }}
            >
              {copied ? <Check /> : <Copy />} Copy
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <Field label="Full name" htmlFor="inv-name" required error={fields.name}>
              <Input id="inv-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
            </Field>
            <Field label="Email" htmlFor="inv-email" required error={fields.email}>
              <Input id="inv-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
            </Field>
            <Field label="Role" htmlFor="inv-role" error={fields.roleId}>
              <Select id="inv-role" value={f.roleId} onChange={(e) => setF({ ...f, roleId: e.target.value })}>
                {assignable.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function MemberMenu({ userId, name, roleId, status, roles }: { userId: string; name: string; roleId: string; status: string; roles: Role[] }) {
  const [roleOpen, setRoleOpen] = React.useState(false);
  const [newRole, setNewRole] = React.useState(roleId);
  const { updateStaffAction, removeStaffAction } = useVendorActions();
  const update = useAction(updateStaffAction, { onSuccess: () => setRoleOpen(false) });
  const remove = useAction(removeStaffAction);
  return (
    <>
      <Dropdown>
        <DropdownTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Manage ${name}`}>
            <MoreHorizontal />
          </Button>
        </DropdownTrigger>
        <DropdownContent>
          <DropdownItem onSelect={() => setRoleOpen(true)}>Change role</DropdownItem>
          {status === "ACTIVE" && <DropdownItem onSelect={() => update.run(userId, { status: "DISABLED" })}>Disable access</DropdownItem>}
          {status === "DISABLED" && <DropdownItem onSelect={() => update.run(userId, { status: "ACTIVE" })}>Restore access</DropdownItem>}
          <ConfirmDialog
            trigger={
              <DropdownItem danger onSelect={(e) => e.preventDefault()}>
                Remove from store
              </DropdownItem>
            }
            title={`Remove ${name}?`}
            description="They're signed out immediately and lose access to your store. Their past actions stay in the history."
            confirmLabel="Remove"
            onConfirm={async () => {
              await remove.run(userId);
            }}
          />
        </DropdownContent>
      </Dropdown>
      <Dialog open={roleOpen} onOpenChange={setRoleOpen}>
        <DialogContent
          size="sm"
          title={`Change ${name}'s role`}
          footer={
            <>
              <DialogClose asChild>
                <Button variant="secondary">Cancel</Button>
              </DialogClose>
              <Button loading={update.pending} onClick={() => update.run(userId, { roleId: newRole })}>
                Save
              </Button>
            </>
          }
        >
          <Select aria-label="Role" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
            {roles.filter((r) => r.key !== "owner").map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function RoleDialog({ role, allowed }: { role?: { id: string; name: string; permissions: string[] }; allowed: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState(role?.name ?? "");
  const [perms, setPerms] = React.useState<string[]>(role?.permissions ?? ["dashboard.view"]);
  const { run, pending, fields } = useAction(useVendorActions().saveRoleAction, { onSuccess: () => setOpen(false) });
  const keys = (Object.keys(VENDOR_PERMISSIONS) as VendorPermission[]).filter((k) => k !== "billing.manage");
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setName(role?.name ?? ""); setPerms(role?.permissions ?? ["dashboard.view"]); } }}>
      <DialogTrigger asChild>
        {role ? (
          <Button variant="ghost" size="icon" aria-label={`Edit ${role.name}`} disabled={!allowed}>
            <Pencil />
          </Button>
        ) : (
          <Button variant="secondary" size="sm" disabled={!allowed}>
            <Plus /> Custom role
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        title={role ? `Edit ${role.name}` : "New custom role"}
        description="Billing stays with the store owner and can't be delegated."
        footer={
          <>
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button loading={pending} onClick={() => run(role?.id ?? null, { name, permissions: perms })}>
              Save role
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Role name" htmlFor="role-name" required error={fields.name}>
            <Input id="role-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Weekend shop assistant" />
          </Field>
          <fieldset>
            <legend className="mb-2 text-[13px] font-medium text-ink">Permissions</legend>
            {fields.permissions && <Notice tone="danger" className="mb-2">{fields.permissions}</Notice>}
            <div className="grid gap-1 sm:grid-cols-2">
              {keys.map((k) => (
                <label key={k} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-surface-2">
                  <Checkbox checked={perms.includes(k)} onCheckedChange={(v) => setPerms(v === true ? [...perms, k] : perms.filter((x) => x !== k))} />
                  {VENDOR_PERMISSIONS[k]}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </DialogContent>
    </Dialog>
  );
}
