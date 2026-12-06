"use client";

import * as React from "react";
import { Check, Copy, KeyRound, Link2, Pencil, ShieldCheck, ShieldOff, Power, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/primitives";
import { SubdomainField, type SubdomainState } from "@/components/app/subdomain-field";
import { useAction } from "@/components/app/use-action";
import { BUSINESS_CATEGORIES, NIGERIAN_STATES } from "@/lib/nigeria";
import {
  adjustLicenseAction,
  changeVendorStatusAction,
  checkSubdomainAction,
  renameSubdomainAction,
  resetVendorAccessAction,
  updateVendorAction,
} from "../../../actions";

type StatusAction = "approve" | "suspend" | "reactivate" | "deactivate";

const STATUS_ACTIONS: Record<StatusAction, { label: string; icon: typeof Power; variant: "primary" | "secondary" | "danger"; needsReason: boolean; description: string }> = {
  approve: { label: "Approve", icon: ShieldCheck, variant: "primary", needsReason: false, description: "The vendor's storefront can go live once their license is valid." },
  reactivate: { label: "Reactivate", icon: RotateCcw, variant: "primary", needsReason: false, description: "Restores access. The license returns to the state of the latest subscription." },
  suspend: { label: "Suspend", icon: ShieldOff, variant: "danger", needsReason: true, description: "Takes the storefront offline and signs out all staff. No data is deleted." },
  deactivate: { label: "Deactivate", icon: Power, variant: "danger", needsReason: true, description: "Closes the store and cancels the license. Data is retained and can be reactivated." },
};

const AVAILABLE: Record<string, StatusAction[]> = {
  PENDING: ["approve", "suspend", "deactivate"],
  ACTIVE: ["suspend", "deactivate"],
  SUSPENDED: ["reactivate", "deactivate"],
  DEACTIVATED: ["reactivate"],
};

export function StatusControls({ tenantId, status, businessName }: { tenantId: string; status: string; businessName: string }) {
  return (
    <>
      {(AVAILABLE[status] ?? []).map((a) => (
        <StatusDialog key={a} tenantId={tenantId} action={a} businessName={businessName} />
      ))}
    </>
  );
}

function StatusDialog({ tenantId, action, businessName }: { tenantId: string; action: StatusAction; businessName: string }) {
  const cfg = STATUS_ACTIONS[action];
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const { run, pending } = useAction(changeVendorStatusAction, { onSuccess: () => setOpen(false) });
  const Icon = cfg.icon;
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setReason(""); }}>
      <DialogTrigger asChild>
        <Button variant={cfg.variant === "danger" ? "secondary" : cfg.variant} className={cfg.variant === "danger" ? "text-danger-strong" : undefined}>
          <Icon /> {cfg.label}
        </Button>
      </DialogTrigger>
      <DialogContent
        size="sm"
        title={`${cfg.label} ${businessName}?`}
        description={cfg.description}
        footer={
          <>
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button variant={cfg.variant === "danger" ? "danger" : "primary"} loading={pending} disabled={cfg.needsReason && !reason.trim()} onClick={() => run(tenantId, action, reason.trim() || null)}>
              {cfg.label}
            </Button>
          </>
        }
      >
        {cfg.needsReason && (
          <Field label="Reason" htmlFor={`reason-${action}`} hint="Recorded in the audit log and shown to SAPOK staff.">
            <Textarea id={`reason-${action}`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} autoFocus />
          </Field>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ResetAccessButton({ tenantId, ownerInvited }: { tenantId: string; ownerInvited: boolean }) {
  const [result, setResult] = React.useState<{ url: string; delivered: boolean; kind: string } | null>(null);
  const [copied, setCopied] = React.useState(false);
  const { run, pending } = useAction(resetVendorAccessAction, {
    success: false,
    onSuccess: (r) => {
      setResult(r);
      toast.success(r.delivered ? "Email sent to the owner" : "Link created");
    },
  });
  return (
    <Dialog open={!!result} onOpenChange={(o) => { if (!o) { setResult(null); setCopied(false); } }}>
      <Button variant="secondary" loading={pending} onClick={() => run(tenantId)}>
        <KeyRound /> {ownerInvited ? "Resend invitation" : "Send password reset"}
      </Button>
      {result && (
        <DialogContent
          size="sm"
          title={result.kind === "VENDOR_INVITATION" ? "Invitation issued" : "Password reset issued"}
          description={result.delivered ? "We emailed the owner a secure one-time link. Previous links no longer work." : "Email isn't configured, so share this one-time link with the owner privately."}
          footer={
            <DialogClose asChild>
              <Button>Done</Button>
            </DialogClose>
          }
        >
          {!result.delivered && (
            <div className="flex gap-2">
              <Input readOnly value={result.url} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-label="Secure link" />
              <Button
                variant="secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(result.url);
                  setCopied(true);
                }}
              >
                {copied ? <Check /> : <Copy />} Copy
              </Button>
            </div>
          )}
          {result.kind === "PASSWORD_RESET" && <p className="mt-3 text-xs text-muted">The owner has been signed out of every device.</p>}
        </DialogContent>
      )}
    </Dialog>
  );
}

export function RenameDialog({ tenantId, currentLabel, rootDomain }: { tenantId: string; currentLabel: string; rootDomain: string }) {
  const [open, setOpen] = React.useState(false);
  const [value, setValue] = React.useState(currentLabel);
  const [state, setState] = React.useState<SubdomainState>({ status: "idle" });
  const { run, pending } = useAction(renameSubdomainAction, { onSuccess: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setValue(currentLabel); }}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Link2 /> Change address
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Change store address"
        description={`The current address ${currentLabel}.${rootDomain} will permanently redirect to the new one, and no other store can ever claim it.`}
        footer={
          <>
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button loading={pending} disabled={value === currentLabel || state.status !== "available"} onClick={() => run(tenantId, value)}>
              Change address
            </Button>
          </>
        }
      >
        <SubdomainField value={value} onChange={setValue} rootDomain={rootDomain} check={checkSubdomainAction} currentLabel={currentLabel} onState={setState} id="rename-subdomain" />
      </DialogContent>
    </Dialog>
  );
}

export function LicenseDialog({ tenantId, plans, currentPlanId }: { tenantId: string; plans: { id: string; name: string }[]; currentPlanId: string | null }) {
  const [open, setOpen] = React.useState(false);
  const [action, setAction] = React.useState<"extend" | "set_plan" | "activate" | "suspend">("extend");
  const [days, setDays] = React.useState("30");
  const [planId, setPlanId] = React.useState(currentPlanId ?? plans[0]?.id ?? "");
  const [reason, setReason] = React.useState("");
  const { run, pending } = useAction(adjustLicenseAction, { onSuccess: () => { setOpen(false); setReason(""); } });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          Adjust license
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Adjust license"
        description="Manual changes are for offline payments, goodwill extensions and enterprise agreements. Every change is audited."
        footer={
          <>
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button
              variant={action === "suspend" ? "danger" : "primary"}
              loading={pending}
              disabled={!reason.trim()}
              onClick={() => run(tenantId, { action, days: Number(days), planId, reason })}
            >
              Apply
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Change" htmlFor="lic-action">
            <Select id="lic-action" value={action} onChange={(e) => setAction(e.target.value as typeof action)}>
              <option value="extend">Extend expiry</option>
              <option value="set_plan">Change plan</option>
              <option value="activate">Activate license</option>
              <option value="suspend">Suspend license</option>
            </Select>
          </Field>
          {action === "extend" && (
            <Field label="Days to add" htmlFor="lic-days" hint="Added to the current expiry, or to today if already expired.">
              <Input id="lic-days" type="number" inputMode="numeric" min={1} max={730} value={days} onChange={(e) => setDays(e.target.value)} />
            </Field>
          )}
          {action === "set_plan" && (
            <Field label="Plan" htmlFor="lic-plan" hint="Entitlements switch immediately. Billing amount is unchanged until the next checkout.">
              <Select id="lic-plan" value={planId} onChange={(e) => setPlanId(e.target.value)}>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          {action === "activate" && <Notice tone="info">Activation keeps the current expiry date. Extend it too if the license has already expired.</Notice>}
          <Field label="Reason" htmlFor="lic-reason" required>
            <Textarea id="lic-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. Bank transfer received, ref 0042" />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

type Details = { businessName: string; ownerName: string; businessEmail: string; phone: string; category: string; description: string; state: string; city: string; address: string };

export function EditDetailsDialog({ tenantId, initial }: { tenantId: string; initial: Details }) {
  const [open, setOpen] = React.useState(false);
  const [f, setF] = React.useState(initial);
  const { run, pending, fields } = useAction(updateVendorAction, { onSuccess: () => setOpen(false) });
  const set = (k: keyof Details, v: string) => setF((p) => ({ ...p, [k]: v }));
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setF(initial); }}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Pencil /> Edit
        </Button>
      </DialogTrigger>
      <DialogContent
        size="lg"
        title="Edit vendor details"
        description="Changing the owner email here does not change the owner's sign-in email."
        footer={
          <>
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button loading={pending} onClick={() => run(tenantId, f)}>
              Save changes
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name" htmlFor="e-bn" error={fields.businessName}>
            <Input id="e-bn" value={f.businessName} onChange={(e) => set("businessName", e.target.value)} />
          </Field>
          <Field label="Category" htmlFor="e-cat">
            <Select id="e-cat" value={f.category} onChange={(e) => set("category", e.target.value)}>
              {[...new Set([f.category, ...BUSINESS_CATEGORIES])].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Owner name" htmlFor="e-on" error={fields.ownerName}>
            <Input id="e-on" value={f.ownerName} onChange={(e) => set("ownerName", e.target.value)} />
          </Field>
          <Field label="Business email" htmlFor="e-em" error={fields.businessEmail}>
            <Input id="e-em" type="email" value={f.businessEmail} onChange={(e) => set("businessEmail", e.target.value)} />
          </Field>
          <Field label="Phone" htmlFor="e-ph">
            <Input id="e-ph" value={f.phone} onChange={(e) => set("phone", e.target.value)} />
          </Field>
          <Field label="State" htmlFor="e-st">
            <Select id="e-st" value={f.state} onChange={(e) => set("state", e.target.value)}>
              <option value="">—</option>
              {NIGERIAN_STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="City" htmlFor="e-ci">
            <Input id="e-ci" value={f.city} onChange={(e) => set("city", e.target.value)} />
          </Field>
          <Field label="Address" htmlFor="e-ad">
            <Input id="e-ad" value={f.address} onChange={(e) => set("address", e.target.value)} />
          </Field>
          <Field label="Description" htmlFor="e-de" className="sm:col-span-2">
            <Textarea id="e-de" value={f.description} onChange={(e) => set("description", e.target.value)} maxLength={1000} />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
