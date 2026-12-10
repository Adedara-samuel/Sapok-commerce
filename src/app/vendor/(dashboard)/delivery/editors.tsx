"use client";

import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Checkbox, Field, Input, MoneyInput, Select, Switch, Textarea } from "@/components/ui/form";
import { useAction } from "@/components/app/use-action";
import { NIGERIAN_STATES } from "@/lib/nigeria";
import { useVendorActions } from "@/components/app/vendor-kit";

/** Used as a Radix trigger child (asChild): it must pass the injected props (onClick, ref, aria-*) to the button. */
function EditTrigger({ edit, label, ...props }: { edit: boolean; label: string } & React.ComponentProps<typeof Button>) {
  return edit ? (
    <Button variant="ghost" size="icon" aria-label={`Edit ${label}`} {...props}>
      <Pencil />
    </Button>
  ) : (
    <Button variant="secondary" size="sm" {...props}>
      <Plus /> Add {label}
    </Button>
  );
}

export type ZoneDraft = { id: string | null; name: string; states: string[]; cities: string[]; feeMinor: number; freeOverMinor: number | null; etaMinDays: number; etaMaxDays: number; isActive: boolean };

export function ZoneDialog({ zone, currency }: { zone: ZoneDraft; currency: string }) {
  const [open, setOpen] = React.useState(false);
  const [z, setZ] = React.useState(zone);
  const [cities, setCities] = React.useState(zone.cities.join(", "));
  const { run, pending, fields } = useAction(useVendorActions().saveZoneAction, { onSuccess: () => setOpen(false) });
  const nationwide = z.states.includes("*");
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setZ(zone); setCities(zone.cities.join(", ")); } }}>
      <DialogTrigger asChild>
        <EditTrigger edit={!!zone.id} label="zone" />
      </DialogTrigger>
      <DialogContent
        size="lg"
        title={zone.id ? `Edit ${zone.name}` : "New delivery zone"}
        description="At checkout, a zone matching the customer's city wins over one matching only their state; a nationwide zone is the fallback."
        footer={
          <>
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button
              loading={pending}
              onClick={() =>
                run(z.id, {
                  ...z,
                  cities: cities.split(",").map((c) => c.trim()).filter(Boolean),
                })
              }
            >
              Save zone
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Zone name" htmlFor="z-name" required error={fields.name} className="sm:col-span-2">
            <Input id="z-name" value={z.name} onChange={(e) => setZ({ ...z, name: e.target.value })} placeholder="e.g. Lagos Island" autoFocus />
          </Field>
          <div className="sm:col-span-2">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[13px] font-medium text-ink">States</span>
              <label className="flex items-center gap-2 text-[13px] text-ink-2">
                <Checkbox checked={nationwide} onCheckedChange={(v) => setZ({ ...z, states: v === true ? ["*"] : [] })} /> Nationwide
              </label>
            </div>
            {!nationwide && (
              <div className="grid max-h-48 grid-cols-2 gap-1 overflow-y-auto rounded-lg border border-line p-2 sm:grid-cols-3">
                {NIGERIAN_STATES.map((s) => (
                  <label key={s} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm text-ink hover:bg-surface-2">
                    <Checkbox checked={z.states.includes(s)} onCheckedChange={(v) => setZ({ ...z, states: v === true ? [...z.states, s] : z.states.filter((x) => x !== s) })} />
                    {s}
                  </label>
                ))}
              </div>
            )}
            {fields.states && <p className="mt-1 text-xs text-danger-strong">{fields.states}</p>}
          </div>
          <Field label="Cities or areas (optional)" htmlFor="z-cities" hint="Comma-separated, e.g. Ikeja, Yaba, Lekki. Leave empty for the whole state." className="sm:col-span-2">
            <Input id="z-cities" value={cities} onChange={(e) => setCities(e.target.value)} />
          </Field>
          <Field label="Delivery fee" htmlFor="z-fee" required error={fields.feeMinor}>
            <MoneyInput id="z-fee" value={z.feeMinor} onChange={(v) => setZ({ ...z, feeMinor: v ?? 0 })} currency={currency} />
          </Field>
          <Field label="Free delivery over" htmlFor="z-free" hint="Optional order value for free delivery.">
            <MoneyInput id="z-free" value={z.freeOverMinor} onChange={(v) => setZ({ ...z, freeOverMinor: v })} currency={currency} />
          </Field>
          <Field label="Delivery time, from (days)" htmlFor="z-min">
            <Input id="z-min" type="number" min={0} max={60} value={z.etaMinDays} onChange={(e) => setZ({ ...z, etaMinDays: Math.max(0, Number(e.target.value) || 0) })} />
          </Field>
          <Field label="to (days)" htmlFor="z-max" error={fields.etaMaxDays}>
            <Input id="z-max" type="number" min={0} max={90} value={z.etaMaxDays} onChange={(e) => setZ({ ...z, etaMaxDays: Math.max(0, Number(e.target.value) || 0) })} />
          </Field>
          <label className="flex items-center gap-2.5 text-sm text-ink">
            <Switch checked={z.isActive} onCheckedChange={(v) => setZ({ ...z, isActive: v })} /> Active
          </label>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export type MethodDraft = { id: string | null; name: string; type: "DELIVERY" | "PICKUP"; description: string; surchargeMinor: number; pickupAddress: string; instructions: string; isActive: boolean; sortOrder: number };

export function MethodDialog({ method, currency }: { method: MethodDraft; currency: string }) {
  const [open, setOpen] = React.useState(false);
  const [m, setM] = React.useState(method);
  const { run, pending, fields } = useAction(useVendorActions().saveMethodAction, { onSuccess: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setM(method); }}>
      <DialogTrigger asChild>
        <EditTrigger edit={!!method.id} label="method" />
      </DialogTrigger>
      <DialogContent
        title={method.id ? `Edit ${method.name}` : "New delivery method"}
        footer={
          <>
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button loading={pending} onClick={() => run(m.id, m)}>Save method</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="m-name" required error={fields.name}>
            <Input id="m-name" value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} placeholder="e.g. Express delivery" />
          </Field>
          <Field label="Type" htmlFor="m-type">
            <Select id="m-type" value={m.type} onChange={(e) => setM({ ...m, type: e.target.value as MethodDraft["type"] })}>
              <option value="DELIVERY">Delivery to address</option>
              <option value="PICKUP">Customer pickup</option>
            </Select>
          </Field>
          <Field label="Description" htmlFor="m-desc" className="sm:col-span-2" hint="Shown at checkout.">
            <Input id="m-desc" value={m.description} onChange={(e) => setM({ ...m, description: e.target.value })} maxLength={200} />
          </Field>
          {m.type === "DELIVERY" ? (
            <Field label="Extra fee" htmlFor="m-sur" hint="Added on top of the zone fee (e.g. for express).">
              <MoneyInput id="m-sur" value={m.surchargeMinor} onChange={(v) => setM({ ...m, surchargeMinor: v ?? 0 })} currency={currency} />
            </Field>
          ) : (
            <Field label="Pickup address" htmlFor="m-addr" className="sm:col-span-2">
              <Input id="m-addr" value={m.pickupAddress} onChange={(e) => setM({ ...m, pickupAddress: e.target.value })} maxLength={300} />
            </Field>
          )}
          <Field label="Instructions for customers" htmlFor="m-ins" className="sm:col-span-2">
            <Textarea id="m-ins" value={m.instructions} onChange={(e) => setM({ ...m, instructions: e.target.value })} maxLength={500} className="min-h-[64px]" />
          </Field>
          <label className="flex items-center gap-2.5 text-sm text-ink">
            <Switch checked={m.isActive} onCheckedChange={(v) => setM({ ...m, isActive: v })} /> Offered at checkout
          </label>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export type RiderDraft = { id: string | null; name: string; phone: string; vehicle: string; isActive: boolean };

export function RiderDialog({ rider }: { rider: RiderDraft }) {
  const [open, setOpen] = React.useState(false);
  const [r, setR] = React.useState(rider);
  const { run, pending, fields } = useAction(useVendorActions().saveRiderAction, { onSuccess: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setR(rider); }}>
      <DialogTrigger asChild>
        <EditTrigger edit={!!rider.id} label="rider" />
      </DialogTrigger>
      <DialogContent
        size="sm"
        title={rider.id ? `Edit ${rider.name}` : "New rider"}
        footer={
          <>
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button loading={pending} onClick={() => run(r.id, r)}>Save rider</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Name" htmlFor="r-name" required error={fields.name}>
            <Input id="r-name" value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} />
          </Field>
          <Field label="Phone" htmlFor="r-phone" required error={fields.phone} hint="Shared with customers when their order is dispatched.">
            <Input id="r-phone" type="tel" value={r.phone} onChange={(e) => setR({ ...r, phone: e.target.value })} />
          </Field>
          <Field label="Vehicle" htmlFor="r-veh">
            <Input id="r-veh" value={r.vehicle} onChange={(e) => setR({ ...r, vehicle: e.target.value })} placeholder="e.g. Motorbike" />
          </Field>
          <label className="flex items-center gap-2.5 text-sm text-ink">
            <Switch checked={r.isActive} onCheckedChange={(v) => setR({ ...r, isActive: v })} /> Available for dispatch
          </label>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteDelivery({ kind, id, name }: { kind: "zone" | "method"; id: string; name: string }) {
  const { deleteZoneAction, deleteMethodAction } = useVendorActions();
  const { run } = useAction(kind === "zone" ? deleteZoneAction : deleteMethodAction);
  return (
    <ConfirmDialog
      trigger={
        <Button variant="danger-ghost" size="icon" aria-label={`Delete ${name}`}>
          <Trash2 />
        </Button>
      }
      title={`Delete ${name}?`}
      description="Customers won't see it at checkout. Past orders keep their delivery details."
      confirmLabel="Delete"
      onConfirm={async () => {
        await run(id);
      }}
    />
  );
}
