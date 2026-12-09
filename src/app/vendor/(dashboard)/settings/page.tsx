import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requireVendor } from "@/server/auth/vendor";
import { db } from "@/server/db";
import { primaryStoreUrl } from "@/server/tenancy/domains";
import { Card, CardBody, CardHeader, Notice, PageHeader } from "@/components/ui/primitives";
import { OnlineToggle, PoliciesForm, StoreSettingsForm } from "./forms";
import { WhatsappCard } from "./whatsapp-card";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { getPlatformSettings } from "@/server/platform/settings";
import { integrations } from "@/server/env";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Store settings" };

const s = (v: string | null | undefined) => v ?? "";

export default async function StoreSettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const ctx = await requireVendor("store.manage");
  const { tab } = await searchParams;
  const [store, storeUrl, domains, ents, platform, waLog] = await Promise.all([
    db.store.findUnique({ where: { tenantId: ctx.tenant.id } }),
    primaryStoreUrl(ctx.tenant.id),
    db.tenantDomain.findMany({ where: { tenantId: ctx.tenant.id }, orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }] }),
    getTenantEntitlements(ctx.tenant.id),
    getPlatformSettings(),
    db.notification.findMany({ where: { tenantId: ctx.tenant.id, channel: "WHATSAPP", templateKey: { startsWith: "oja_order" } }, orderBy: { createdAt: "desc" }, take: 6 }),
  ]);
  if (!store) notFound();
  const policies = (store.policies ?? {}) as Partial<{ about: string; privacy: string; terms: string; shipping: string; returns: string; faq: { q: string; a: string }[] }>;
  const social = (store.socialLinks ?? {}) as Record<string, string>;
  const hours = Array.isArray(store.businessHours) ? (store.businessHours as { day: string; open: string; close: string; closed: boolean }[]) : [];
  const active = tab === "policies" ? "policies" : "general";
  const editable = ctx.access === "full";

  return (
    <>
      <PageHeader title="Store settings" description="Details customers see on your storefront." />
      <nav className="mb-6 flex gap-1 border-b border-line" aria-label="Settings sections">
        {[
          ["general", "General"],
          ["policies", "Policies & FAQ"],
        ].map(([k, label]) => (
          <Link key={k} href={k === "general" ? "/vendor/settings" : "/vendor/settings?tab=policies"} aria-current={active === k ? "page" : undefined} className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${active === k ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"}`}>
            {label}
          </Link>
        ))}
      </nav>
      {!editable && <Notice tone="warning" className="mb-6">Your subscription isn&apos;t active, so settings are read-only.</Notice>}
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <fieldset disabled={!editable} className="min-w-0">
          {active === "general" ? (
            <StoreSettingsForm
              initial={{
                name: store.name,
                tagline: s(store.tagline),
                description: s(store.description),
                logoUrl: s(store.logoUrl),
                faviconUrl: s(store.faviconUrl),
                bannerUrl: s(store.bannerUrl),
                contactEmail: s(store.contactEmail),
                contactPhone: s(store.contactPhone),
                whatsapp: s(store.whatsapp),
                address: s(store.address),
                city: s(store.city),
                state: s(store.state),
                socialLinks: { instagram: s(social.instagram), facebook: s(social.facebook), x: s(social.x), tiktok: s(social.tiktok), youtube: s(social.youtube) },
                businessHours: hours,
                currency: store.currency,
                timezone: store.timezone,
                seoTitle: s(store.seoTitle),
                seoDescription: s(store.seoDescription),
                taxRateBps: store.taxRateBps,
                taxInclusive: store.taxInclusive,
              }}
            />
          ) : (
            <PoliciesForm initial={{ about: s(policies.about), privacy: s(policies.privacy), terms: s(policies.terms), shipping: s(policies.shipping), returns: s(policies.returns), faq: policies.faq ?? [] }} />
          )}
        </fieldset>
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Availability" />
            <CardBody>{editable ? <OnlineToggle isOnline={store.isOnline} message={s(store.offlineMessage)} /> : <p className="text-sm text-muted">{store.isOnline ? "Online" : "Offline"}</p>}</CardBody>
          </Card>
          <WhatsappCard
            comingSoon={!integrations().whatsappLive}
            enabled={store.whatsappUpdates}
            planIncludes={ents["notifications.whatsapp"].enabled}
            platformReady={integrations().whatsapp && platform.notifyWhatsapp}
            canEdit={editable}
            canBill={ctx.permissions.includes("billing.manage")}
            log={waLog.map((n) => ({ id: n.id, recipient: n.recipient, template: n.templateKey, status: n.status, error: n.error, at: formatDateTime(n.createdAt), read: Boolean(n.readAt) }))}
          />
          <Card>
            <CardHeader title="Store address" />
            <CardBody className="flex flex-col gap-2 text-sm">
              {storeUrl && (
                <a href={storeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 break-all font-mono text-brand hover:underline">
                  {storeUrl.replace(/^https?:\/\//, "")} <ExternalLink className="size-3.5 shrink-0" />
                </a>
              )}
              {domains.filter((d) => d.status === "REDIRECT").length > 0 && (
                <p className="text-xs text-muted">Old addresses redirect here: {domains.filter((d) => d.status === "REDIRECT").map((d) => d.hostname).join(", ")}</p>
              )}
              <p className="text-xs text-muted">To change your store address, contact SAPOK support. Your old address will keep redirecting to the new one.</p>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
