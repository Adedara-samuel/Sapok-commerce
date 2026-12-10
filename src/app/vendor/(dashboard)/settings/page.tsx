import { notFound } from "next/navigation";
import { requireVendor } from "@/server/auth/vendor";
import { db } from "@/server/db";
import { primaryStoreUrl } from "@/server/tenancy/domains";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { getPlatformSettings } from "@/server/platform/settings";
import { integrations } from "@/server/env";
import { formatDateTime } from "@/lib/utils";
import { SettingsView } from "./view";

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

  return (
    <SettingsView
      base="/vendor"
      tab={tab}
      editable={ctx.access === "full"}
      canBill={ctx.permissions.includes("billing.manage")}
      data={{
        general: {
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
        },
        policies: { about: s(policies.about), privacy: s(policies.privacy), terms: s(policies.terms), shipping: s(policies.shipping), returns: s(policies.returns), faq: policies.faq ?? [] },
        isOnline: store.isOnline,
        offlineMessage: s(store.offlineMessage),
        whatsapp: {
          comingSoon: !integrations().whatsappLive,
          enabled: store.whatsappUpdates,
          planIncludes: ents["notifications.whatsapp"].enabled,
          platformReady: integrations().whatsapp && platform.notifyWhatsapp,
          log: waLog.map((n) => ({ id: n.id, recipient: n.recipient, template: n.templateKey, status: n.status, error: n.error, at: formatDateTime(n.createdAt), read: Boolean(n.readAt) })),
        },
        storeUrl,
        redirects: domains.filter((d) => d.status === "REDIRECT").map((d) => d.hostname),
      }}
    />
  );
}
