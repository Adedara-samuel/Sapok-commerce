import "server-only";
import { headers } from "next/headers";
import type { StoreContext } from "@/lib/storefront/types";
import { requireDemo } from "../gate";
import { createDemoRepo } from "@/server/demo/repo";
import { DEMO_IDENTITIES } from "@/server/demo/fixtures";
import type { DemoState } from "@/server/demo/state";

/**
 * The demo storefront, built from the store owner's sandbox: their settings,
 * policies and published design (or the editor's draft when previewing).
 */
export function demoStoreContext(s: DemoState, draft = false): StoreContext {
  const st = s.settings;
  const social = Object.fromEntries(Object.entries(st.socialLinks).filter(([, v]) => v));
  return {
    basePath: "/demo/store",
    apiBase: "",
    isDemo: true,
    isPreview: true,
    isDraft: draft,
    canonicalOrigin: null,
    store: {
      name: st.name,
      tagline: st.tagline || null,
      description: st.description || null,
      logoUrl: st.logoUrl || null,
      faviconUrl: st.faviconUrl || null,
      currency: "NGN",
      contactEmail: st.contactEmail || null,
      contactPhone: st.contactPhone || null,
      whatsapp: st.whatsapp || null,
      address: st.address || null,
      city: st.city || null,
      state: st.state || null,
      socialLinks: social,
      businessHours: st.businessHours,
      policies: st.policies,
      seoTitle: st.seoTitle || null,
      seoDescription: st.seoDescription || null,
      taxRateBps: st.taxRateBps,
      taxInclusive: st.taxInclusive,
    },
    theme: draft ? s.design.draft : s.theme,
    customer: s.shopperSignedIn ? { id: "c-chioma", name: DEMO_IDENTITIES.customer.name, email: DEMO_IDENTITIES.customer.email } : null,
    paymentsReady: true,
    // The demo store is on a Business-level plan: shows what upgrading unlocks.
    features: { reviews: true, googleSignIn: true, whatsappUpdates: false /* coming soon */ },
  };
}

export async function demoStore(nextPath: string) {
  const s = await requireDemo(`/demo/store${nextPath === "/" ? "" : nextPath}`, "customer");
  // The store editor previews the owner's unpublished draft (?preview=draft, flagged by the proxy).
  const draft = (await headers()).get("x-store-preview") === "draft" && s.role === "vendor";
  return { s, ctx: demoStoreContext(s, draft), repo: createDemoRepo(s), href: (p: string) => `/demo/store${p === "/" ? "" : p}${draft ? `${p.includes("?") ? "&" : "?"}preview=draft` : ""}` };
}
