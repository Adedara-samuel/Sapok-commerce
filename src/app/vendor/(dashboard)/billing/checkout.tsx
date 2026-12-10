"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useVendorActions } from "@/components/app/vendor-kit";

type Interval = "MONTHLY" | "QUARTERLY" | "ANNUAL";

export function IntervalToggle({ intervals, value, onChange }: { intervals: Interval[]; value: Interval; onChange: (i: Interval) => void }) {
  const label: Record<Interval, string> = { MONTHLY: "Monthly", QUARTERLY: "Quarterly", ANNUAL: "Yearly" };
  return (
    <div className="inline-flex rounded-lg border border-line bg-surface p-1" role="radiogroup" aria-label="Billing period">
      {intervals.map((i) => (
        <button key={i} type="button" role="radio" aria-checked={value === i} onClick={() => onChange(i)} className={cn("rounded-md px-3 py-1.5 text-sm font-medium", value === i ? "bg-brand text-brand-ink" : "text-ink-2 hover:text-ink")}>
          {label[i]}
        </button>
      ))}
    </div>
  );
}

export function PayButton({ planId, interval, label, variant = "primary", disabled }: { planId: string; interval: Interval; label: string; variant?: "primary" | "secondary"; disabled?: boolean }) {
  const [pending, start] = React.useTransition();
  const { startCheckoutAction } = useVendorActions();
  return (
    <Button
      variant={variant}
      className="w-full"
      loading={pending}
      disabled={disabled}
      onClick={() =>
        start(async () => {
          // On success the server redirects to Paystack's secure checkout.
          const res = await startCheckoutAction(planId, interval);
          if (res && !res.ok) toast.error(res.error);
        })
      }
    >
      {label}
    </Button>
  );
}

export type PlanCard = {
  id: string;
  name: string;
  description: string | null;
  isCurrent: boolean;
  prices: { interval: Interval; amountLabel: string; noteLabel: string | null }[];
  features: string[];
};

export function PlanPicker({ plans, paymentsReady }: { plans: PlanCard[]; paymentsReady: boolean }) {
  const all = [...new Set(plans.flatMap((p) => p.prices.map((x) => x.interval)))] as Interval[];
  const order: Interval[] = ["MONTHLY", "QUARTERLY", "ANNUAL"];
  const intervals = order.filter((i) => all.includes(i));
  const [interval, setInterval] = React.useState<Interval>(intervals[0] ?? "MONTHLY");
  return (
    <div className="flex flex-col gap-5">
      {intervals.length > 1 && <IntervalToggle intervals={intervals} value={interval} onChange={setInterval} />}
      <div className="grid gap-4 lg:grid-cols-3">
        {plans.map((p) => {
          const price = p.prices.find((x) => x.interval === interval);
          return (
            <div key={p.id} className={cn("flex flex-col rounded-xl border bg-surface p-5", p.isCurrent ? "border-brand ring-1 ring-brand" : "border-line")}>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-ink">{p.name}</h3>
                {p.isCurrent && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">Current plan</span>}
              </div>
              {p.description && <p className="mt-1 text-sm text-muted">{p.description}</p>}
              <div className="mt-4 min-h-[52px]">
                {price ? (
                  <>
                    <div className="font-display text-2xl font-bold text-ink">{price.amountLabel}</div>
                    {price.noteLabel && <div className="text-xs text-muted">{price.noteLabel}</div>}
                  </>
                ) : (
                  <div className="text-sm text-muted">Not available {interval === "ANNUAL" ? "yearly" : interval.toLowerCase()}</div>
                )}
              </div>
              <ul className="mt-4 flex flex-1 flex-col gap-1.5 text-sm text-ink-2">
                {p.features.map((f) => (
                  <li key={f}>• {f}</li>
                ))}
              </ul>
              <div className="mt-5">
                {price ? (
                  <PayButton planId={p.id} interval={interval} label={p.isCurrent ? "Renew" : "Switch to this plan"} variant={p.isCurrent ? "primary" : "secondary"} disabled={!paymentsReady} />
                ) : (
                  <Button variant="secondary" className="w-full" disabled>
                    Unavailable
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
