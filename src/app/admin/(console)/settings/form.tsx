"use client";

import * as React from "react";
import type { PlatformSettings } from "@/server/platform/settings";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/primitives";
import { Field, Input, MoneyInput, Select, Switch, Textarea } from "@/components/ui/form";
import { useAction } from "@/components/app/use-action";
import { SUPPORTED_CURRENCIES, TIMEZONES } from "@/lib/nigeria";
import { saveSettingsAction } from "../../actions";

function ToggleRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start justify-between gap-4 py-3">
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

export function SettingsForm({ initial }: { initial: PlatformSettings }) {
  const [s, setS] = React.useState(initial);
  const [reminders, setReminders] = React.useState(initial.renewalReminderDays.join(", "));
  const { run, pending, fields } = useAction(saveSettingsAction);
  const set = <K extends keyof PlatformSettings>(k: K, v: PlatformSettings[K]) => setS((p) => ({ ...p, [k]: v }));

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        const days = reminders
          .split(",")
          .map((x) => Number(x.trim()))
          .filter((n) => Number.isInteger(n) && n > 0);
        run({ ...s, renewalReminderDays: [...new Set(days)].sort((a, b) => b - a) });
      }}
    >
      <Card>
        <CardHeader title="Platform" />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field label="Platform name" htmlFor="s-name" error={fields.platformName}>
            <Input id="s-name" value={s.platformName} onChange={(e) => set("platformName", e.target.value)} />
          </Field>
          <Field label="Support email" htmlFor="s-support" error={fields.supportEmail}>
            <Input id="s-support" type="email" value={s.supportEmail} onChange={(e) => set("supportEmail", e.target.value)} />
          </Field>
          <Field label="Default currency" htmlFor="s-cur">
            <Select id="s-cur" value={s.defaultCurrency} onChange={(e) => set("defaultCurrency", e.target.value)}>
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Default timezone" htmlFor="s-tz">
            <Select id="s-tz" value={s.defaultTimezone} onChange={(e) => set("defaultTimezone", e.target.value)}>
              {TIMEZONES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Default tax rate (%)" htmlFor="s-tax" hint="Suggested for new stores. Nigeria VAT is 7.5%." error={fields.defaultTaxRateBps}>
            <Input id="s-tax" type="number" step="0.01" min={0} max={50} value={s.defaultTaxRateBps / 100} onChange={(e) => set("defaultTaxRateBps", Math.round(Number(e.target.value) * 100) || 0)} />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Licensing & renewals" />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field label="Grace period (days)" htmlFor="s-grace" hint="Stores stay online this long after a missed renewal." error={fields.graceDays}>
            <Input id="s-grace" type="number" min={0} max={60} value={s.graceDays} onChange={(e) => set("graceDays", Number(e.target.value) || 0)} />
          </Field>
          <Field label="Default trial (days)" htmlFor="s-trial" error={fields.defaultTrialDays}>
            <Input id="s-trial" type="number" min={0} max={90} value={s.defaultTrialDays} onChange={(e) => set("defaultTrialDays", Number(e.target.value) || 0)} />
          </Field>
          <Field label="Renewal reminders (days before expiry)" htmlFor="s-rem" hint="Comma-separated, e.g. 7, 3, 1" error={fields.renewalReminderDays}>
            <Input id="s-rem" value={reminders} onChange={(e) => setReminders(e.target.value.replace(/[^\d,\s]/g, ""))} />
          </Field>
          <Field label="Automatic renewal attempts" htmlFor="s-att" error={fields.maxRenewalAttempts}>
            <Input id="s-att" type="number" min={1} max={10} value={s.maxRenewalAttempts} onChange={(e) => set("maxRenewalAttempts", Number(e.target.value) || 1)} />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Live demo" description="Visitors pay a one-time fee to SAPOK TECH's Paystack account to unlock the demo." />
        <CardBody className="flex flex-col gap-4">
          <ToggleRow label="Charge for demo access" hint="When off (or the price is $0), the demo is free to open." checked={s.demoPaywallEnabled} onChange={(v) => set("demoPaywallEnabled", v)} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Price (US dollars)" htmlFor="s-demousd" error={fields.demoAccessFeeUsdCents} hint="Shown to visitors in dollars.">
              <Input
                id="s-demousd"
                type="number"
                min={0}
                step="0.01"
                leading={<span className="text-sm font-semibold text-muted">$</span>}
                value={(s.demoAccessFeeUsdCents / 100).toString()}
                onChange={(e) => set("demoAccessFeeUsdCents", Math.max(0, Math.round((Number(e.target.value) || 0) * 100)))}
                disabled={!s.demoPaywallEnabled}
              />
            </Field>
            <Field label="Naira per $1" htmlFor="s-rate" error={fields.usdToNgnRate} hint="Update when the exchange rate moves.">
              <Input
                id="s-rate"
                type="number"
                min={1}
                step="1"
                leading={<span className="text-sm font-semibold text-muted">₦</span>}
                value={String(s.usdToNgnRate)}
                onChange={(e) => set("usdToNgnRate", Math.max(1, Number(e.target.value) || 1))}
                disabled={!s.demoPaywallEnabled}
              />
            </Field>
            <Field label="Access length (days)" htmlFor="s-demodays" error={fields.demoAccessDays}>
              <Input id="s-demodays" type="number" min={1} max={90} value={s.demoAccessDays} onChange={(e) => set("demoAccessDays", Math.max(1, Number(e.target.value) || 1))} disabled={!s.demoPaywallEnabled} />
            </Field>
          </div>
          <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-ink-2">
            Paystack will charge <strong className="text-ink">₦{Math.round((s.demoAccessFeeUsdCents / 100) * s.usdToNgnRate).toLocaleString()}</strong> (${(s.demoAccessFeeUsdCents / 100).toFixed(2)} × ₦{s.usdToNgnRate.toLocaleString()}). Payments are collected in naira.
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Onboarding & availability" />
        <CardBody className="divide-y divide-line py-1">
          <ToggleRow label="Require approval for new vendors" hint="New vendors start as Pending unless approved at creation." checked={s.vendorApprovalRequired} onChange={(v) => set("vendorApprovalRequired", v)} />
          <ToggleRow label="Email notifications" checked={s.notifyEmail} onChange={(v) => set("notifyEmail", v)} />
          <ToggleRow label="WhatsApp notifications" hint="Requires a WhatsApp provider in the server environment." checked={s.notifyWhatsapp} onChange={(v) => set("notifyWhatsapp", v)} />
          <ToggleRow label="Maintenance mode" hint="Shows a maintenance notice on vendor dashboards and storefronts." checked={s.maintenanceMode} onChange={(v) => set("maintenanceMode", v)} />
          {s.maintenanceMode && (
            <div className="py-3">
              <Field label="Maintenance message" htmlFor="s-mm">
                <Textarea id="s-mm" value={s.maintenanceMessage} onChange={(e) => set("maintenanceMessage", e.target.value)} maxLength={240} className="min-h-[60px]" />
              </Field>
            </div>
          )}
        </CardBody>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" loading={pending}>
          Save settings
        </Button>
      </div>
    </form>
  );
}
