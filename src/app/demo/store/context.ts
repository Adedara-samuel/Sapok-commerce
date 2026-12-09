import "server-only";
import type { StoreContext } from "@/lib/storefront/types";
import { requireDemo } from "../gate";
import { createDemoRepo } from "@/server/demo/repo";
import { DEMO_IDENTITIES } from "@/server/demo/fixtures";
import type { DemoState } from "@/server/demo/state";

export function demoStoreContext(s: DemoState): StoreContext {
  return {
    basePath: "/demo/store",
    apiBase: "",
    isDemo: true,
    isPreview: true,
    isDraft: false,
    canonicalOrigin: null,
    store: {
      name: "SAPOK FASHION",
      tagline: "Contemporary African fashion, made in Lagos.",
      description: "SAPOK FASHION is a sample store used to demonstrate Oja.",
      logoUrl: null,
      faviconUrl: null,
      currency: "NGN",
      contactEmail: "hello@sapokfashion.demo",
      contactPhone: "+234 800 000 0000",
      whatsapp: null,
      address: "Admiralty Way",
      city: "Lekki",
      state: "Lagos",
      socialLinks: {},
      businessHours: [],
      policies: {
        about: "SAPOK FASHION is a fictional brand created to demonstrate Oja. Products, orders and customers here are sample data.",
        shipping: "Lagos deliveries take 1–2 days (₦2,500, free over ₦100,000). Other states take 3–5 days (₦4,500). Store pickup is free.",
        returns: "Unworn items can be returned within 14 days for an exchange or refund.",
        faq: [
          { q: "Is this a real store?", a: "No. SAPOK FASHION is a demo store. No real orders, deliveries or payments happen here." },
          { q: "Which discount codes work?", a: "Try WELCOME10 for 10% off, or FREESHIP for free delivery on orders over ₦30,000." },
        ],
      },
      seoTitle: null,
      seoDescription: null,
      taxRateBps: 0,
      taxInclusive: false,
    },
    theme: s.theme,
    customer: s.shopperSignedIn ? { id: "c-chioma", name: DEMO_IDENTITIES.customer.name, email: DEMO_IDENTITIES.customer.email } : null,
    paymentsReady: true,
    // The demo store is on a Business-level plan: shows what upgrading unlocks.
    features: { reviews: true, googleSignIn: true, whatsappUpdates: false /* coming soon */ },
  };
}

export async function demoStore(nextPath: string) {
  const s = await requireDemo(`/demo/store${nextPath === "/" ? "" : nextPath}`, "customer");
  return { s, ctx: demoStoreContext(s), repo: createDemoRepo(s), href: (p: string) => `/demo/store${p === "/" ? "" : p}` };
}
