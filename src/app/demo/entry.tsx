"use client";

import * as React from "react";
import { Loader2, Lock, ShieldCheck, ShoppingBag, Store, UserCog } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Notice } from "@/components/ui/primitives";
import { demoSignInAction, unlockDemoAction } from "./actions";

export function UnlockForm({ priceLabel, days, paymentsReady }: { priceLabel: string; days: number; paymentsReady: boolean }) {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const [pending, start] = React.useTransition();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await unlockDemoAction({ name, email });
          if (r && !r.ok) {
            setFields(r.fields ?? {});
            toast.error(r.error);
          }
        });
      }}
    >
      <Field label="Your name" htmlFor="u-name" error={fields.name}>
        <Input id="u-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
      </Field>
      <Field label="Email" htmlFor="u-email" error={fields.email} hint="We'll email your receipt and access link here.">
        <Input id="u-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </Field>
      {!paymentsReady && <Notice tone="warning">Online payment isn&apos;t available right now. Please book a demo instead.</Notice>}
      <Button type="submit" size="lg" loading={pending} disabled={!paymentsReady}>
        <Lock /> Unlock for {priceLabel}
      </Button>
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted">
        <ShieldCheck className="size-3.5" /> One-time payment via Paystack · {days} days of access
      </p>
    </form>
  );
}

const ROLES = [
  { role: "vendor" as const, icon: Store, title: "Store owner", text: "Run SAPOK FASHION: products, orders, stock, customers and store design." },
  { role: "customer" as const, icon: ShoppingBag, title: "Shopper", text: "Browse the storefront, add to cart and check out with a simulated payment." },
  { role: "admin" as const, icon: UserCog, title: "SAPOK Super Admin", text: "See the platform view: vendors, licenses, plans and approvals." },
];

export function RolePicker({ identities, password }: { identities: Record<"admin" | "vendor" | "customer", { email: string; name: string }>; password: string }) {
  const [pending, setPending] = React.useState<string | null>(null);
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {ROLES.map((r) => (
        <div key={r.role} className="flex flex-col rounded-xl border border-line bg-surface p-5 shadow-sm">
          <div className="grid size-10 place-items-center rounded-lg bg-brand-soft text-brand">
            <r.icon className="size-5" />
          </div>
          <h3 className="mt-4 font-display text-lg font-semibold text-ink">{r.title}</h3>
          <p className="mt-1 flex-1 text-sm text-muted">{r.text}</p>
          <dl className="mt-4 rounded-lg bg-surface-2 px-3 py-2 font-mono text-[11px] text-ink-2">
            <div className="truncate">{identities[r.role].email}</div>
            <div>password: {password}</div>
          </dl>
          <Button
            className="mt-4 w-full"
            disabled={!!pending}
            onClick={async () => {
              setPending(r.role);
              const res = await demoSignInAction(r.role);
              if (res && !res.ok) {
                toast.error(res.error);
                setPending(null);
              }
            }}
          >
            {pending === r.role && <Loader2 className="animate-spin" />} Enter as {r.title.toLowerCase()}
          </Button>
        </div>
      ))}
    </div>
  );
}
