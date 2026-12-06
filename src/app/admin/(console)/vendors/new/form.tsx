"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Copy, MailWarning } from "lucide-react";
import { toast } from "sonner";
import { subdomainFromBusinessName } from "@/lib/slug";
import { BUSINESS_CATEGORIES, NIGERIAN_STATES, SUPPORTED_CURRENCIES, TIMEZONES } from "@/lib/nigeria";
import { templateForCategory, getTemplate } from "@/lib/themes/templates";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, Notice } from "@/components/ui/primitives";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { SubdomainField, type SubdomainState } from "@/components/app/subdomain-field";
import { useAction } from "@/components/app/use-action";
import { checkSubdomainAction, createVendorAction } from "../../../actions";
import { cn } from "@/lib/utils";

type PlanOpt = { id: string; name: string; trialDays: number; priceLabel: string };

export function CreateVendorForm({ plans, rootDomain, emailConfigured, approvalRequired }: { plans: PlanOpt[]; rootDomain: string; emailConfigured: boolean; approvalRequired: boolean }) {
  const [f, setF] = React.useState({
    businessName: "",
    ownerName: "",
    businessEmail: "",
    phone: "",
    category: BUSINESS_CATEGORIES[0] as string,
    description: "",
    state: "Lagos",
    city: "",
    address: "",
    planId: plans[0]?.id ?? "",
    currency: "NGN",
    timezone: "Africa/Lagos",
    status: (approvalRequired ? "PENDING" : "ACTIVE") as "PENDING" | "ACTIVE",
    sendInvitation: true,
  });
  const [subdomain, setSubdomain] = React.useState("");
  const [subTouched, setSubTouched] = React.useState(false);
  const [subState, setSubState] = React.useState<SubdomainState>({ status: "idle" });
  const [created, setCreated] = React.useState<{ id: string; invitationUrl: string; emailDelivered: boolean } | null>(null);
  const { run, pending, fields } = useAction(createVendorAction, { refresh: false, onSuccess: (d) => setCreated(d) });

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  React.useEffect(() => {
    if (!subTouched) setSubdomain(subdomainFromBusinessName(f.businessName));
  }, [f.businessName, subTouched]);

  const template = getTemplate(templateForCategory(f.category));

  if (created) return <CreatedPanel {...created} businessName={f.businessName} />;

  return (
    <form
      className="grid gap-6 lg:grid-cols-[1fr_340px]"
      onSubmit={(e) => {
        e.preventDefault();
        if (subState.status === "unavailable") {
          toast.error("Choose an available store address first");
          return;
        }
        run({ ...f, subdomain, country: "NG" });
      }}
    >
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader title="Business" />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name" htmlFor="businessName" required error={fields.businessName} className="sm:col-span-2">
              <Input id="businessName" value={f.businessName} onChange={(e) => set("businessName", e.target.value)} required maxLength={120} autoFocus />
            </Field>
            <div className="sm:col-span-2">
              <SubdomainField
                value={subdomain}
                onChange={(v) => {
                  setSubTouched(true);
                  setSubdomain(v);
                }}
                rootDomain={rootDomain}
                check={checkSubdomainAction}
                city={f.city || undefined}
                error={fields.subdomain}
                onState={setSubState}
              />
            </div>
            <Field label="Category" htmlFor="category" required hint={`Starts with the ${template.name} template; the vendor can switch later.`}>
              <Select id="category" value={f.category} onChange={(e) => set("category", e.target.value)}>
                {BUSINESS_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Business phone" htmlFor="phone" error={fields.phone}>
              <Input id="phone" type="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+234…" />
            </Field>
            <Field label="Description" htmlFor="description" className="sm:col-span-2" error={fields.description}>
              <Textarea id="description" value={f.description} onChange={(e) => set("description", e.target.value)} maxLength={1000} placeholder="What the business sells (shown on the storefront)." />
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Owner" description="The owner receives an invitation to set their own password. SAPOK staff never see vendor passwords." />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <Field label="Owner's full name" htmlFor="ownerName" required error={fields.ownerName}>
              <Input id="ownerName" value={f.ownerName} onChange={(e) => set("ownerName", e.target.value)} required />
            </Field>
            <Field label="Owner's email" htmlFor="businessEmail" required error={fields.businessEmail} hint="Used to sign in to the vendor dashboard.">
              <Input id="businessEmail" type="email" value={f.businessEmail} onChange={(e) => set("businessEmail", e.target.value)} required />
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Location & locale" />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <Field label="State" htmlFor="state">
              <Select id="state" value={f.state} onChange={(e) => set("state", e.target.value)}>
                {NIGERIAN_STATES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </Field>
            <Field label="City" htmlFor="city">
              <Input id="city" value={f.city} onChange={(e) => set("city", e.target.value)} />
            </Field>
            <Field label="Address" htmlFor="address" className="sm:col-span-2">
              <Input id="address" value={f.address} onChange={(e) => set("address", e.target.value)} />
            </Field>
            <Field label="Currency" htmlFor="currency">
              <Select id="currency" value={f.currency} onChange={(e) => set("currency", e.target.value)}>
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Timezone" htmlFor="timezone">
              <Select id="timezone" value={f.timezone} onChange={(e) => set("timezone", e.target.value)}>
                {TIMEZONES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            </Field>
          </CardBody>
        </Card>
      </div>

      <div className="flex flex-col gap-6 lg:sticky lg:top-20 lg:self-start">
        <Card>
          <CardHeader title="Plan" />
          <CardBody className="flex flex-col gap-2">
            {plans.length === 0 ? (
              <Notice tone="warning">
                No active plans. <Link href="/admin/plans">Create a plan</Link> first.
              </Notice>
            ) : (
              plans.map((p) => (
                <label
                  key={p.id}
                  className={cn("flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors", f.planId === p.id ? "border-brand bg-brand-soft/50" : "border-line hover:border-line-strong")}
                >
                  <input type="radio" name="planId" value={p.id} checked={f.planId === p.id} onChange={() => set("planId", p.id)} className="peer sr-only" />
                  <span
                    aria-hidden
                    className={cn(
                      "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border peer-focus-visible:ring-3 peer-focus-visible:ring-brand/30",
                      f.planId === p.id ? "border-brand bg-brand" : "border-line-strong bg-surface",
                    )}
                  >
                    {f.planId === p.id && <span className="size-1.5 rounded-full bg-brand-ink" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2 text-sm font-medium text-ink">
                      {p.name}
                      <span className="tabular text-[13px] font-normal text-muted">{p.priceLabel}</span>
                    </span>
                    <span className="text-xs text-muted">{p.trialDays > 0 ? `${p.trialDays}-day free trial` : "Payment required to activate"}</span>
                  </span>
                </label>
              ))
            )}
            {fields.planId && <p className="text-xs text-danger-strong">{fields.planId}</p>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Activation" />
          <CardBody className="flex flex-col gap-4">
            <Field label="Initial status" htmlFor="status" hint={f.status === "PENDING" ? "Storefront stays offline until you approve the vendor." : "Store can go live as soon as the owner signs in."}>
              <Select id="status" value={f.status} onChange={(e) => set("status", e.target.value as "PENDING" | "ACTIVE")}>
                <option value="ACTIVE">Approved (active)</option>
                <option value="PENDING">Pending approval</option>
              </Select>
            </Field>
            <label className="flex items-start gap-2.5 text-sm text-ink">
              <Checkbox checked={f.sendInvitation} onCheckedChange={(v) => set("sendInvitation", v === true)} className="mt-0.5" />
              <span>
                Email the owner an invitation
                {!emailConfigured && <span className="block text-xs text-warning">Email isn&apos;t configured; you&apos;ll get a link to share instead.</span>}
              </span>
            </label>
            <Button type="submit" size="lg" loading={pending} disabled={!plans.length || subState.status === "checking"}>
              Create vendor
            </Button>
          </CardBody>
        </Card>
      </div>
    </form>
  );
}

function CreatedPanel({ id, invitationUrl, emailDelivered, businessName }: { id: string; invitationUrl: string; emailDelivered: boolean; businessName: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <Card className="mx-auto max-w-xl">
      <CardBody className="flex flex-col items-center gap-4 py-10 text-center">
        <div className="grid size-12 place-items-center rounded-full bg-success-soft text-success">
          <Check className="size-6" />
        </div>
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">{businessName} is set up</h2>
          <p className="mt-1 text-sm text-muted">
            {emailDelivered ? "We emailed the owner an invitation to activate their account." : "Share this one-time activation link with the owner. It expires in 72 hours."}
          </p>
        </div>
        {!emailDelivered && (
          <div className="w-full text-left">
            <Notice tone="warning" title="Invitation not emailed">
              <span className="flex items-start gap-2">
                <MailWarning className="mt-0.5 size-4 shrink-0" /> Send this link privately. Anyone with it can set the owner&apos;s password.
              </span>
            </Notice>
            <div className="mt-3 flex gap-2">
              <Input readOnly value={invitationUrl} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-label="Invitation link" />
              <Button
                variant="secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(invitationUrl);
                  setCopied(true);
                  toast.success("Link copied");
                }}
              >
                {copied ? <Check /> : <Copy />} Copy
              </Button>
            </div>
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <Button asChild>
            <Link href={`/admin/vendors/${id}`}>Open vendor</Link>
          </Button>
          <Button variant="secondary" asChild>
            <a href="/admin/vendors/new">Create another</a>
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
