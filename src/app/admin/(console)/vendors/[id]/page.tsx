import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requirePlatformUser } from "@/server/auth/platform";
import { getVendorDetail } from "@/server/platform/vendors";
import { getEffectiveLicense } from "@/server/licensing/service";
import { listPlans } from "@/server/billing/plans";
import { env, storeUrl } from "@/server/env";
import { formatMoney } from "@/lib/money";
import { LICENSE_LABEL, INTERVAL_LABEL, type LicenseStatusKey } from "@/lib/licensing";
import { LICENSE_TONE, SUBSCRIPTION_STATUS, TENANT_STATUS, TXN_STATUS, statusOf } from "@/lib/status";
import { formatDate, formatDateTime, titleCase } from "@/lib/utils";
import { Avatar, Badge, Card, CardBody, CardHeader, KeyValue, Notice, PageHeader, StatCard } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { EditDetailsDialog, LicenseDialog, RenameDialog, ResetAccessButton, StatusControls } from "./controls";

export async function generateMetadata() {
  return { title: "Vendor" };
}

export default async function VendorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePlatformUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  await getEffectiveLicense(id); // apply any due time-based license transitions first
  const [d, plans] = await Promise.all([getVendorDetail(id), listPlans()]);
  if (!d) notFound();
  const { tenant: t, owner, license } = { ...d, license: d.tenant.license };
  const st = statusOf(TENANT_STATUS, t.status);
  const primary = t.domains.find((x) => x.isPrimary && x.status === "ACTIVE");
  const aliases = t.domains.filter((x) => x.status === "REDIRECT");
  const ls = license?.status as LicenseStatusKey | undefined;

  return (
    <>
      <PageHeader
        back={{ href: "/admin/vendors", label: "Vendors" }}
        title={
          <span className="flex items-center gap-3">
            <Avatar name={t.businessName} src={t.logoUrl} size={36} />
            {t.businessName}
          </span>
        }
        meta={
          <Badge tone={st.tone} dot>
            {st.label}
          </Badge>
        }
        description={`${t.category} · created ${formatDate(t.createdAt)}`}
        actions={
          <>
            {owner && <ResetAccessButton tenantId={t.id} ownerInvited={owner.status === "INVITED"} />}
            <StatusControls tenantId={t.id} status={t.status} businessName={t.businessName} />
          </>
        }
      />

      {t.statusReason && (t.status === "SUSPENDED" || t.status === "DEACTIVATED") && (
        <Notice tone="danger" title={`${st.label}${t.suspendedAt ? ` on ${formatDate(t.suspendedAt)}` : ""}`} className="mb-6">
          {t.statusReason}
        </Notice>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Products" value={t._count.products.toLocaleString()} />
        <StatCard label="Orders" value={t._count.orders.toLocaleString()} />
        <StatCard label="Customers" value={d.customers.toLocaleString()} />
        <StatCard label="Vendor sales (GMV)" value={formatMoney(d.gmvMinor, t.currency)} hint="Vendor revenue, not SAPOK's" />
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="flex flex-col gap-6 xl:col-span-2">
          <Card>
            <CardHeader
              title="Store address"
              actions={primary?.label ? <RenameDialog tenantId={t.id} currentLabel={primary.label} rootDomain={env().ROOT_DOMAIN} /> : undefined}
            />
            <CardBody className="flex flex-col gap-3">
              {primary ? (
                <a href={storeUrl(primary.hostname)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-mono text-sm text-brand hover:underline">
                  {primary.hostname} <ExternalLink className="size-3.5" />
                </a>
              ) : (
                <span className="text-sm text-muted">No active address</span>
              )}
              <p className="text-xs text-muted">Storefront {t.store?.isOnline ? "is switched on by the vendor" : "is switched off by the vendor"}; it is publicly visible only when the vendor is active and the license is valid.</p>
              {aliases.length > 0 && (
                <div>
                  <div className="eyebrow mb-1.5">Redirecting aliases (protected)</div>
                  <ul className="flex flex-wrap gap-1.5">
                    {aliases.map((a) => (
                      <li key={a.id} className="rounded-md border border-line bg-surface-2 px-2 py-0.5 font-mono text-xs text-ink-2" title={a.retiredAt ? `Retired ${formatDate(a.retiredAt)}` : undefined}>
                        {a.hostname}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Business details"
              actions={
                <EditDetailsDialog
                  tenantId={t.id}
                  initial={{
                    businessName: t.businessName,
                    ownerName: t.ownerName,
                    businessEmail: t.businessEmail,
                    phone: t.phone ?? "",
                    category: t.category,
                    description: t.description ?? "",
                    state: t.state ?? "",
                    city: t.city ?? "",
                    address: t.address ?? "",
                  }}
                />
              }
            />
            <CardBody>
              <KeyValue
                items={[
                  { label: "Owner", value: owner ? `${owner.name} · ${owner.email}` : t.ownerName },
                  { label: "Owner account", value: owner ? (owner.status === "INVITED" ? "Invitation not yet accepted" : `${titleCase(owner.status)}${owner.lastLoginAt ? ` · last sign-in ${formatDateTime(owner.lastLoginAt)}` : ""}`) : "—" },
                  { label: "Business email", value: t.businessEmail },
                  { label: "Phone", value: t.phone ?? "—" },
                  { label: "Location", value: [t.address, t.city, t.state, t.country].filter(Boolean).join(", ") || "—" },
                  { label: "Currency / timezone", value: `${t.currency} · ${t.timezone}` },
                  { label: "Staff accounts", value: t._count.vendorUsers.toLocaleString() },
                  { label: "Description", value: t.description ?? "—" },
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Subscription payments" description="Payments made by this vendor to SAPOK TECH." />
            {d.transactions.length === 0 ? (
              <CardBody className="text-sm text-muted">No subscription payments yet.</CardBody>
            ) : (
              <Table>
                <THead>
                  <tr>
                    <TH>Reference</TH>
                    <TH>Type</TH>
                    <TH>Status</TH>
                    <TH className="text-right">Amount</TH>
                    <TH>Date</TH>
                  </tr>
                </THead>
                <tbody>
                  {d.transactions.map((x) => {
                    const s = statusOf(TXN_STATUS, x.status);
                    return (
                      <TR key={x.id}>
                        <TD className="font-mono text-xs">{x.reference}</TD>
                        <TD>{titleCase(x.kind)}</TD>
                        <TD>
                          <Badge tone={s.tone}>{s.label}</Badge>
                          {x.failureReason && <span className="mt-0.5 block text-xs text-muted">{x.failureReason}</span>}
                        </TD>
                        <TD className="tabular text-right">{formatMoney(x.amountMinor, x.currency)}</TD>
                        <TD className="whitespace-nowrap text-muted">{formatDateTime(x.paidAt ?? x.createdAt)}</TD>
                      </TR>
                    );
                  })}
                </tbody>
              </Table>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="License" actions={license ? <LicenseDialog tenantId={t.id} plans={plans.map((p) => ({ id: p.id, name: p.name }))} currentPlanId={license.planId} /> : undefined} />
            <CardBody>
              {license && ls ? (
                <KeyValue
                  className="sm:grid-cols-[110px_1fr]"
                  items={[
                    { label: "Status", value: <Badge tone={LICENSE_TONE[ls]}>{LICENSE_LABEL[ls]}</Badge> },
                    { label: "Plan", value: d.plan?.name ?? "—" },
                    { label: "Expires", value: license.expiresAt ? formatDate(license.expiresAt) : "No expiry" },
                    ...(license.graceEndsAt ? [{ label: "Grace ends", value: formatDate(license.graceEndsAt) }] : []),
                    { label: "License key", value: <span className="font-mono text-xs">{license.licenseKey}</span> },
                    ...(license.suspendedReason ? [{ label: "Reason", value: license.suspendedReason }] : []),
                  ]}
                />
              ) : (
                <p className="text-sm text-muted">No license on record.</p>
              )}
            </CardBody>
            {license && license.events.length > 0 && (
              <ol className="border-t border-line px-5 py-4">
                {license.events.map((e) => (
                  <li key={e.id} className="relative border-l border-line pb-3 pl-4 last:pb-0">
                    <span className="absolute -left-[4.5px] top-1.5 size-2 rounded-full bg-line-strong" aria-hidden />
                    <div className="text-[13px] text-ink">
                      {e.fromStatus ? `${LICENSE_LABEL[e.fromStatus as LicenseStatusKey]} → ` : ""}
                      {LICENSE_LABEL[e.toStatus as LicenseStatusKey]}
                    </div>
                    {e.reason && <div className="text-xs text-muted">{e.reason}</div>}
                    <div className="text-xs text-faint">{formatDateTime(e.createdAt)}</div>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card>
            <CardHeader title="Subscriptions" />
            {t.subscriptions.length === 0 ? (
              <CardBody className="text-sm text-muted">None</CardBody>
            ) : (
              <ul className="divide-y divide-line">
                {t.subscriptions.map((s) => {
                  const ss = statusOf(SUBSCRIPTION_STATUS, s.status);
                  return (
                    <li key={s.id} className="flex items-start justify-between gap-3 px-5 py-3 text-sm">
                      <div>
                        <div className="font-medium text-ink">
                          {s.plan.name} · {INTERVAL_LABEL[s.interval]}
                        </div>
                        <div className="text-xs text-muted">
                          {formatMoney(s.amountMinor, s.currency)}
                          {s.currentPeriodEnd ? ` · period ends ${formatDate(s.currentPeriodEnd)}` : ""}
                          {s.cardLast4 ? ` · ${s.cardBrand ?? "card"} ••${s.cardLast4}` : ""}
                        </div>
                      </div>
                      <Badge tone={ss.tone}>{ss.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Recent activity" />
            {d.activity.length === 0 ? (
              <CardBody className="text-sm text-muted">No activity yet.</CardBody>
            ) : (
              <ul className="divide-y divide-line">
                {d.activity.map((a) => (
                  <li key={a.id} className="px-5 py-2.5">
                    <div className="font-mono text-[11px] text-muted">{a.action}</div>
                    {a.summary && <div className="text-[13px] text-ink">{a.summary}</div>}
                    <div className="text-xs text-faint">
                      {a.actorName ?? titleCase(a.actorType)} · {formatDateTime(a.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
