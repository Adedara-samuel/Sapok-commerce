import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { db } from "../db";
import { resolveStoreHost } from "../tenancy/domains";
import { getEffectiveLicense } from "../licensing/service";
import { getCustomer } from "../auth/customer";
import { getVendorContext } from "../auth/vendor";
import { storePaymentsReady } from "../payments/gateways";
import { getTenantEntitlements } from "../entitlements/service";
import { whatsappUpdatesEnabled } from "../notifications/whatsapp";
import { integrations, storeUrl } from "../env";
import { storefrontOpen } from "@/lib/licensing";
import { themeConfigSchema, type ThemeConfig } from "@/lib/themes/schema";
import { getTemplate } from "@/lib/themes/templates";
import type { StoreContext, StoreInfo } from "@/lib/storefront/types";

export type StoreLoad =
  | { kind: "ok"; tenantId: string; ctx: StoreContext }
  | { kind: "redirect"; to: string }
  | { kind: "not_found" }
  | { kind: "unavailable"; reason: "suspended" | "expired" | "offline" | "pending"; store: Pick<StoreInfo, "name" | "logoUrl" | "contactEmail" | "contactPhone">; message: string | null };

export function parseTheme(raw: unknown, templateKey: string): ThemeConfig {
  const parsed = themeConfigSchema.safeParse(raw);
  return parsed.success ? parsed.data : getTemplate(templateKey).config;
}

export function toStoreInfo(s: {
  name: string; tagline: string | null; description: string | null; logoUrl: string | null; faviconUrl: string | null; currency: string;
  contactEmail: string | null; contactPhone: string | null; whatsapp: string | null; address: string | null; city: string | null; state: string | null;
  socialLinks: unknown; businessHours: unknown; policies: unknown; seoTitle: string | null; seoDescription: string | null; taxRateBps: number; taxInclusive: boolean;
}): StoreInfo {
  return {
    name: s.name,
    tagline: s.tagline,
    description: s.description,
    logoUrl: s.logoUrl,
    faviconUrl: s.faviconUrl,
    currency: s.currency,
    contactEmail: s.contactEmail,
    contactPhone: s.contactPhone,
    whatsapp: s.whatsapp,
    address: s.address,
    city: s.city,
    state: s.state,
    socialLinks: (s.socialLinks as StoreInfo["socialLinks"]) ?? {},
    businessHours: Array.isArray(s.businessHours) ? (s.businessHours as StoreInfo["businessHours"]) : [],
    policies: (s.policies as StoreInfo["policies"]) ?? {},
    seoTitle: s.seoTitle,
    seoDescription: s.seoDescription,
    taxRateBps: s.taxRateBps,
    taxInclusive: s.taxInclusive,
  };
}

/**
 * Load a storefront for the `site` route segment (a subdomain label or a full
 * custom hostname). Cached per request.
 */
export const loadStore = cache(async (siteRaw: string): Promise<StoreLoad> => {
  const site = decodeURIComponent(siteRaw).toLowerCase();
  const resolved = site.includes(".") ? await resolveStoreHost({ hostname: site }) : await resolveStoreHost({ label: site });
  if (!resolved) return { kind: "not_found" };

  const h = await headers();
  const onStoreHost = h.get("x-sapok-surface") === "store";
  // Draft preview: requested via ?preview=draft on the app host AND the viewer is staff of this store.
  let previewDraft = false;
  if (!onStoreHost && h.get("x-store-preview") === "draft") {
    const vendor = await getVendorContext();
    previewDraft = vendor?.tenant.id === resolved.tenantId && vendor.permissions.includes("theme.manage");
  }
  const opts = { previewDraft };
  if (resolved.redirectTo && onStoreHost) return { kind: "redirect", to: resolved.redirectTo };
  if (!onStoreHost && site !== resolved.slug && !site.includes(".")) return { kind: "redirect", to: `/store/${resolved.slug}` };

  const tenant = await db.tenant.findUnique({ where: { id: resolved.tenantId }, include: { store: true } });
  if (!tenant?.store) return { kind: "not_found" };
  const store = tenant.store;
  const brief = { name: store.name, logoUrl: store.logoUrl, contactEmail: store.contactEmail, contactPhone: store.contactPhone };

  if (tenant.status === "SUSPENDED" || tenant.status === "DEACTIVATED") return { kind: "unavailable", reason: "suspended", store: brief, message: null };
  if (tenant.status === "PENDING") return { kind: "unavailable", reason: "pending", store: brief, message: null };
  const license = await getEffectiveLicense(tenant.id);
  if (!license || !storefrontOpen(license.status)) return { kind: "unavailable", reason: license?.status === "SUSPENDED" ? "suspended" : "expired", store: brief, message: null };
  if (!store.isOnline && !opts.previewDraft) return { kind: "unavailable", reason: "offline", store: brief, message: store.offlineMessage };

  const theme = store.activeThemeId ? await db.storeTheme.findFirst({ where: { id: store.activeThemeId, tenantId: tenant.id } }) : null;
  const themeConfig = parseTheme(opts.previewDraft ? theme?.draftConfig : (theme?.publishedConfig ?? theme?.draftConfig), theme?.templateKey ?? "commons");

  const [customer, paymentsReady, ents, whatsappUpdates] = await Promise.all([getCustomer(tenant.id), storePaymentsReady(tenant.id), getTenantEntitlements(tenant.id), whatsappUpdatesEnabled(tenant.id)]);
  const basePath = onStoreHost ? "" : `/store/${resolved.slug}`;

  return {
    kind: "ok",
    tenantId: tenant.id,
    ctx: {
      basePath,
      apiBase: `/api/storefront/${encodeURIComponent(onStoreHost ? site : resolved.slug)}`,
      isDemo: false,
      isPreview: !onStoreHost,
      isDraft: opts.previewDraft,
      canonicalOrigin: storeUrl(resolved.primaryHost),
      store: toStoreInfo(store),
      theme: themeConfig,
      customer: customer ? { id: customer.id, name: customer.name, email: customer.email } : null,
      paymentsReady,
      features: { reviews: ents.reviews.enabled, googleSignIn: integrations().google && ents["auth.google"].enabled, whatsappUpdates },
    },
  };
});

/** Resolve the tenant for storefront API calls (site comes from the URL; the proxy guarantees it matches the host). */
export async function tenantForSite(siteRaw: string) {
  const site = decodeURIComponent(siteRaw).toLowerCase();
  const resolved = site.includes(".") ? await resolveStoreHost({ hostname: site }) : await resolveStoreHost({ label: site });
  if (!resolved) return null;
  const tenant = await db.tenant.findUnique({ where: { id: resolved.tenantId }, include: { store: true } });
  if (!tenant?.store || tenant.status !== "ACTIVE") return null;
  const license = await getEffectiveLicense(tenant.id);
  if (!license || !storefrontOpen(license.status)) return null;
  return { tenant, store: tenant.store };
}
