"use client";

import * as React from "react";
import { Pencil, Plus, Search, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Checkbox, Field, Input, MoneyInput, Select, Switch } from "@/components/ui/form";
import { DateTimePicker } from "@/components/ui/date-time";
import { useAction } from "@/components/app/use-action";
import { useVendorActions } from "@/components/app/vendor-kit";

export type CouponDraft = {
  id: string | null;
  code: string;
  description: string;
  type: "PERCENTAGE" | "FIXED" | "FREE_SHIPPING";
  scope: "ORDER" | "PRODUCTS" | "CATEGORIES";
  value: number;
  minSubtotalMinor: number;
  maxDiscountMinor: number | null;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  productIds: string[];
  categoryIds: string[];
  isActive: boolean;
};

function PickList({ items, selected, onChange, label }: { items: { id: string; name: string }[]; selected: string[]; onChange: (v: string[]) => void; label: string }) {
  const [q, setQ] = React.useState("");
  const shown = items.filter((i) => i.name.toLowerCase().includes(q.toLowerCase())).slice(0, 100);
  return (
    <div className="rounded-lg border border-line">
      <div className="border-b border-line p-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${label}`} leading={<Search />} aria-label={`Search ${label}`} />
      </div>
      <ul className="max-h-48 overflow-y-auto p-1">
        {shown.length === 0 && <li className="px-2 py-3 text-center text-sm text-muted">Nothing found</li>}
        {shown.map((i) => (
          <li key={i.id}>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-surface-2">
              <Checkbox checked={selected.includes(i.id)} onCheckedChange={(v) => onChange(v === true ? [...selected, i.id] : selected.filter((x) => x !== i.id))} />
              {i.name}
            </label>
          </li>
        ))}
      </ul>
      <div className="border-t border-line px-3 py-1.5 text-xs text-muted">{selected.length} selected</div>
    </div>
  );
}

export function CouponDialog({ coupon, currency, products, categories }: { coupon: CouponDraft; currency: string; products: { id: string; name: string }[]; categories: { id: string; name: string }[] }) {
  const [open, setOpen] = React.useState(false);
  const [c, setC] = React.useState(coupon);
  const { run, pending, fields } = useAction(useVendorActions().saveCouponAction, { onSuccess: () => setOpen(false) });
  const upd = (p: Partial<CouponDraft>) => setC((x) => ({ ...x, ...p }));

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setC(coupon); }}>
      <DialogTrigger asChild>
        {coupon.id ? (
          <Button variant="ghost" size="icon" aria-label={`Edit ${coupon.code}`}>
            <Pencil />
          </Button>
        ) : (
          <Button>
            <Plus /> Create discount
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        size="lg"
        title={coupon.id ? `Edit ${coupon.code}` : "New discount code"}
        footer={
          <>
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button
              loading={pending}
              onClick={() =>
                run(c.id, {
                  ...c,
                  startsAt: c.startsAt ? new Date(c.startsAt) : null,
                  endsAt: c.endsAt ? new Date(c.endsAt) : null,
                  productIds: c.scope === "PRODUCTS" ? c.productIds : [],
                  categoryIds: c.scope === "CATEGORIES" ? c.categoryIds : [],
                })
              }
            >
              Save discount
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" htmlFor="cp-code" required error={fields.code} hint="Customers type this at checkout.">
            <div className="flex gap-2">
              <Input id="cp-code" value={c.code} onChange={(e) => upd({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })} maxLength={32} className="font-mono uppercase" />
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="Generate a code"
                onClick={() => upd({ code: Array.from(crypto.getRandomValues(new Uint8Array(8))).map((b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("") })}
              >
                <Shuffle />
              </Button>
            </div>
          </Field>
          <Field label="Internal description" htmlFor="cp-desc">
            <Input id="cp-desc" value={c.description} onChange={(e) => upd({ description: e.target.value })} maxLength={200} placeholder="e.g. Instagram campaign" />
          </Field>
          <Field label="Discount type" htmlFor="cp-type">
            <Select id="cp-type" value={c.type} onChange={(e) => upd({ type: e.target.value as CouponDraft["type"], value: 0 })}>
              <option value="PERCENTAGE">Percentage off</option>
              <option value="FIXED">Fixed amount off</option>
              <option value="FREE_SHIPPING">Free delivery</option>
            </Select>
          </Field>
          {c.type === "PERCENTAGE" && (
            <Field label="Percentage" htmlFor="cp-pct" error={fields.value}>
              <Input id="cp-pct" type="number" min={1} max={100} step="0.5" value={c.value ? c.value / 100 : ""} onChange={(e) => upd({ value: Math.round(Number(e.target.value) * 100) || 0 })} trailing={<span className="pr-1 text-sm">%</span>} />
            </Field>
          )}
          {c.type === "FIXED" && (
            <Field label="Amount off" htmlFor="cp-amt" error={fields.value}>
              <MoneyInput id="cp-amt" value={c.value || null} onChange={(v) => upd({ value: v ?? 0 })} currency={currency} />
            </Field>
          )}
          {c.type === "FREE_SHIPPING" && <div className="hidden sm:block" />}
          <Field label="Applies to" htmlFor="cp-scope">
            <Select id="cp-scope" value={c.scope} onChange={(e) => upd({ scope: e.target.value as CouponDraft["scope"] })} disabled={c.type === "FREE_SHIPPING"}>
              <option value="ORDER">Entire order</option>
              <option value="PRODUCTS">Specific products</option>
              <option value="CATEGORIES">Specific categories</option>
            </Select>
          </Field>
          <Field label="Minimum order value" htmlFor="cp-min" hint="Leave empty for no minimum.">
            <MoneyInput id="cp-min" value={c.minSubtotalMinor || null} onChange={(v) => upd({ minSubtotalMinor: v ?? 0 })} currency={currency} />
          </Field>
          {c.scope === "PRODUCTS" && c.type !== "FREE_SHIPPING" && (
            <Field label="Products" className="sm:col-span-2" error={fields.productIds}>
              <PickList items={products} selected={c.productIds} onChange={(productIds) => upd({ productIds })} label="products" />
            </Field>
          )}
          {c.scope === "CATEGORIES" && c.type !== "FREE_SHIPPING" && (
            <Field label="Categories" className="sm:col-span-2" error={fields.categoryIds}>
              <PickList items={categories} selected={c.categoryIds} onChange={(categoryIds) => upd({ categoryIds })} label="categories" />
            </Field>
          )}
          {c.type === "PERCENTAGE" && (
            <Field label="Maximum discount" htmlFor="cp-max" hint="Optional cap on the amount taken off.">
              <MoneyInput id="cp-max" value={c.maxDiscountMinor} onChange={(v) => upd({ maxDiscountMinor: v })} currency={currency} />
            </Field>
          )}
          <Field label="Starts" htmlFor="cp-start" hint="Leave empty to start now.">
            <DateTimePicker value={c.startsAt ? new Date(c.startsAt) : null} onChange={(d) => upd({ startsAt: d ? d.toISOString() : null })} />
          </Field>
          <Field label="Ends" htmlFor="cp-end" error={fields.endsAt} hint="Leave empty for no end date.">
            <DateTimePicker value={c.endsAt ? new Date(c.endsAt) : null} onChange={(d) => upd({ endsAt: d ? d.toISOString() : null })} min={c.startsAt ? new Date(c.startsAt) : new Date()} />
          </Field>
          <Field label="Total uses" htmlFor="cp-limit" hint="Empty means unlimited.">
            <Input id="cp-limit" type="number" min={1} value={c.usageLimit ?? ""} onChange={(e) => upd({ usageLimit: e.target.value ? Math.max(1, Math.floor(Number(e.target.value))) : null })} />
          </Field>
          <Field label="Uses per customer" htmlFor="cp-per" hint="Empty means unlimited.">
            <Input id="cp-per" type="number" min={1} value={c.perCustomerLimit ?? ""} onChange={(e) => upd({ perCustomerLimit: e.target.value ? Math.max(1, Math.floor(Number(e.target.value))) : null })} />
          </Field>
          <label className="flex items-center gap-2.5 text-sm text-ink sm:col-span-2">
            <Switch checked={c.isActive} onCheckedChange={(v) => upd({ isActive: v })} /> Active
          </label>
        </div>
      </DialogContent>
    </Dialog>
  );
}
