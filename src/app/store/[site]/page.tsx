import { notFound } from "next/navigation";
import { loadStore } from "@/server/storefront/context";
import { createDbStorefrontRepo } from "@/server/storefront/repo";
import { Sections } from "@/components/storefront/sections";
import { JsonLd } from "@/components/storefront/json-ld";

export default async function StoreHome({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  const load = await loadStore(site);
  if (load.kind !== "ok") notFound();
  const { ctx, tenantId } = load;
  const origin = ctx.canonicalOrigin ?? "";
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Store",
          name: ctx.store.name,
          description: ctx.store.description ?? undefined,
          url: origin || undefined,
          logo: ctx.store.logoUrl ?? undefined,
          telephone: ctx.store.contactPhone ?? undefined,
          email: ctx.store.contactEmail ?? undefined,
          address: ctx.store.city ? { "@type": "PostalAddress", streetAddress: ctx.store.address ?? undefined, addressLocality: ctx.store.city, addressRegion: ctx.store.state ?? undefined, addressCountry: "NG" } : undefined,
          potentialAction: origin ? { "@type": "SearchAction", target: `${origin}/shop?q={query}`, "query-input": "required name=query" } : undefined,
        }}
      />
      <Sections ctx={ctx} repo={createDbStorefrontRepo(tenantId)} sections={ctx.theme.sections} />
    </>
  );
}
