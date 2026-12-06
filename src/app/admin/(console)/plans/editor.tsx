"use client";

import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Checkbox, Field, Input, MoneyInput, Switch, Textarea } from "@/components/ui/form";
import { DatePicker } from "@/components/ui/date-time";
import { useAction } from "@/components/app/use-action";
import { ENTITLEMENTS, UNLIMITED } from "@/lib/entitlements";
import { INTERVAL_LABEL } from "@/lib/licensing";
import { savePlanAction, setPlanActiveAction } from "../../actions";

type Interval = "MONTHLY" | "QUARTERLY" | "ANNUAL";
export type PlanDraft = {
  id: string | null;
  code: string;
  name: string;
  description: string;
  isActive: boolean;
  isCustom: boolean;
  sortOrder: number;
  currency: string;
  trialDays: number;
  setupFeeMinor: number;
  prices: { interval: Interval; amountMinor: number; promoAmountMinor: number | null; promoEndsAt: string | null; isActive: boolean }[];
  entitlements: { key: string; enabled: boolean; limit: number | null }[];
};

export function emptyPlan(): PlanDraft {
  return {
    id: null,
    code: "",
    name: "",
    description: "",
    isActive: true,
    isCustom: false,
    sortOrder: 0,
    currency: "NGN",
    trialDays: 14,
    setupFeeMinor: 0,
    prices: [{ interval: "MONTHLY", amountMinor: 0, promoAmountMinor: null, promoEndsAt: null, isActive: true }],
    entitlements: ENTITLEMENTS.map((e) => ({ key: e.key, enabled: e.default.enabled, limit: "limit" in e.default ? (e.default.limit ?? null) : null })),
  };
}

export function PlanEditor({ plan, trigger }: { plan: PlanDraft; trigger: "edit" | "create" }) {
  const [open, setOpen] = React.useState(false);
  const [p, setP] = React.useState(plan);
  const { run, pending, fields } = useAction(savePlanAction, { onSuccess: () => setOpen(false) });
  const upd = (patch: Partial<PlanDraft>) => setP((x) => ({ ...x, ...patch }));
  const usedIntervals = new Set(p.prices.map((x) => x.interval));
  const nextInterval = (["MONTHLY", "QUARTERLY", "ANNUAL"] as Interval[]).find((i) => !usedIntervals.has(i));

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setP(plan); }}>
      <DialogTrigger asChild>
        {trigger === "create" ? (
          <Button>
            <Plus /> New plan
          </Button>
        ) : (
          <Button variant="ghost" size="sm">
            <Pencil /> Edit
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        size="xl"
        title={p.id ? `Edit ${plan.name}` : "New plan"}
        description="Prices apply to new checkouts and renewals. Entitlements take effect immediately for every store on this plan."
        footer={
          <>
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button
              loading={pending}
              onClick={() =>
                run(p.id, {
                  ...p,
                  prices: p.prices.map((x) => ({ ...x, promoEndsAt: x.promoEndsAt ? new Date(x.promoEndsAt) : null })),
                  entitlements: p.entitlements.map((e) => ({ key: e.key, enabled: e.enabled, limit: e.limit })),
                })
              }
            >
              Save plan
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-6">
          <section className="grid gap-4 sm:grid-cols-3">
            <Field label="Name" htmlFor="pl-name" required error={fields.name}>
              <Input id="pl-name" value={p.name} onChange={(e) => upd({ name: e.target.value })} />
            </Field>
            <Field label="Code" htmlFor="pl-code" required error={fields.code} hint="Stable identifier, e.g. BUSINESS">
              <Input id="pl-code" value={p.code} onChange={(e) => upd({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, "") })} className="font-mono" />
            </Field>
            <Field label="Display order" htmlFor="pl-sort">
              <Input id="pl-sort" type="number" min={0} max={100} value={p.sortOrder} onChange={(e) => upd({ sortOrder: Number(e.target.value) || 0 })} />
            </Field>
            <Field label="Description" htmlFor="pl-desc" className="sm:col-span-3">
              <Textarea id="pl-desc" value={p.description} onChange={(e) => upd({ description: e.target.value })} maxLength={300} className="min-h-[60px]" />
            </Field>
            <Field label="Free trial (days)" htmlFor="pl-trial" hint="0 means payment is required to activate.">
              <Input id="pl-trial" type="number" min={0} max={90} value={p.trialDays} onChange={(e) => upd({ trialDays: Number(e.target.value) || 0 })} />
            </Field>
            <Field label="One-time setup fee" htmlFor="pl-setup" hint="Charged on the first payment only.">
              <MoneyInput id="pl-setup" value={p.setupFeeMinor} onChange={(v) => upd({ setupFeeMinor: v ?? 0 })} currency={p.currency} />
            </Field>
            <div className="flex flex-col justify-end gap-3 pb-1">
              <label className="flex items-center gap-2.5 text-sm text-ink">
                <Switch checked={p.isActive} onCheckedChange={(v) => upd({ isActive: v })} /> Available for new vendors
              </label>
              <label className="flex items-center gap-2.5 text-sm text-ink">
                <Checkbox checked={p.isCustom} onCheckedChange={(v) => upd({ isCustom: v === true })} /> Custom / enterprise plan
              </label>
            </div>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">Prices</h3>
              {nextInterval && (
                <Button variant="ghost" size="sm" onClick={() => upd({ prices: [...p.prices, { interval: nextInterval, amountMinor: 0, promoAmountMinor: null, promoEndsAt: null, isActive: true }] })}>
                  <Plus /> Add {INTERVAL_LABEL[nextInterval].toLowerCase()} price
                </Button>
              )}
            </div>
            {fields.prices && <p className="mb-2 text-xs text-danger-strong">{fields.prices}</p>}
            <div className="flex flex-col gap-2">
              {p.prices.map((price, i) => {
                const setPrice = (patch: Partial<PlanDraft["prices"][number]>) => upd({ prices: p.prices.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                return (
                  <div key={price.interval} className="grid items-end gap-3 rounded-lg border border-line p-3 sm:grid-cols-[110px_1fr_1fr_1fr_auto]">
                    <div className="pb-2 text-sm font-medium text-ink">{INTERVAL_LABEL[price.interval]}</div>
                    <Field label="Price" htmlFor={`pr-${i}`}>
                      <MoneyInput id={`pr-${i}`} value={price.amountMinor} onChange={(v) => setPrice({ amountMinor: v ?? 0 })} currency={p.currency} />
                    </Field>
                    <Field label="Promo price" htmlFor={`pp-${i}`} hint="Optional">
                      <MoneyInput id={`pp-${i}`} value={price.promoAmountMinor} onChange={(v) => setPrice({ promoAmountMinor: v })} currency={p.currency} />
                    </Field>
                    <Field label="Promo ends" htmlFor={`pe-${i}`} hint={price.promoAmountMinor != null ? "Empty means no end date" : " "}>
                      <DatePicker
                        id={`pe-${i}`}
                        value={price.promoEndsAt ? new Date(price.promoEndsAt) : null}
                        onChange={(d) => setPrice({ promoEndsAt: d ? d.toISOString() : null })}
                        min={new Date()}
                        disabled={price.promoAmountMinor == null}
                        placeholder="No end date"
                      />
                    </Field>
                    <Button variant="danger-ghost" size="icon" aria-label={`Remove ${INTERVAL_LABEL[price.interval]} price`} disabled={p.prices.length === 1} onClick={() => upd({ prices: p.prices.filter((_, j) => j !== i) })}>
                      <Trash2 />
                    </Button>
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold text-ink">Entitlements</h3>
            <div className="divide-y divide-line rounded-lg border border-line">
              {ENTITLEMENTS.map((def) => {
                const e = p.entitlements.find((x) => x.key === def.key) ?? { key: def.key, enabled: false, limit: null };
                const setEnt = (patch: Partial<typeof e>) => {
                  const others = p.entitlements.filter((x) => x.key !== def.key);
                  upd({ entitlements: [...others, { ...e, ...patch }] });
                };
                const unlimited = e.limit === UNLIMITED || e.limit == null;
                return (
                  <div key={def.key} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink">{def.label}</div>
                      <div className="text-xs text-muted">{def.description}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      {def.kind === "limit" && e.enabled && (
                        <>
                          <label className="flex items-center gap-1.5 text-xs text-muted">
                            <Checkbox checked={unlimited} onCheckedChange={(v) => setEnt({ limit: v === true ? UNLIMITED : (def.default.limit ?? 10) })} /> Unlimited
                          </label>
                          {!unlimited && (
                            <Input
                              type="number"
                              min={0}
                              className="w-24"
                              aria-label={`${def.label} limit`}
                              value={e.limit ?? 0}
                              onChange={(ev) => setEnt({ limit: Math.max(0, Number(ev.target.value) || 0) })}
                            />
                          )}
                          {"unit" in def && <span className="w-14 text-xs text-muted">{def.unit}</span>}
                        </>
                      )}
                      <Switch checked={e.enabled} onCheckedChange={(v) => setEnt({ enabled: v })} aria-label={`${def.label} included`} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PlanActiveSwitch({ id, isActive, name }: { id: string; isActive: boolean; name: string }) {
  const { run, pending } = useAction(setPlanActiveAction);
  return <Switch checked={isActive} disabled={pending} onCheckedChange={(v) => run(id, v)} aria-label={`${name} available for new vendors`} />;
}
