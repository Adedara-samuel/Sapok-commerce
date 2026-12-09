import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { loadStore } from "@/server/storefront/context";
import { createDbStorefrontRepo } from "@/server/storefront/repo";
import { StoreProvider } from "@/components/storefront/provider";
import { StoreHeader } from "@/components/storefront/header";
import { StoreFooter } from "@/components/storefront/footer";
import { StoreUnavailable } from "@/components/storefront/unavailable";
import { themeRootCss, themeVars } from "@/components/storefront/theme-vars";
import { storeFonts } from "../fonts";
import { storeActions } from "../action-bundle";
import { env } from "@/server/env";
import { storefrontUrl } from "@/server/storefront/site";

type Params = { params: Promise<{ site: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { site } = await params;
  const load = await loadStore(site);
  if (load.kind !== "ok") return { title: load.kind === "unavailable" ? load.store.name : "Store not found", robots: { index: false } };
  const s = load.ctx.store;
  return {
    // `absolute` keeps the platform's own " · Oja" suffix off vendor storefronts.
    title: { absolute: s.seoTitle || s.name, template: `%s · ${s.name}` },
    description: s.seoDescription || s.tagline || s.description?.slice(0, 160) || undefined,
    icons: s.faviconUrl ? { icon: s.faviconUrl } : undefined,
    metadataBase: load.ctx.canonicalOrigin ? new URL(load.ctx.canonicalOrigin) : undefined,
    openGraph: { siteName: s.name, type: "website", images: s.logoUrl ? [s.logoUrl] : undefined },
    // App-host preview paths and drafts are never indexed; the store's own host is canonical.
    robots: load.ctx.isPreview ? { index: false, follow: false } : undefined,
  };
}

export default async function StoreLayout({ params, children }: Params & { children: React.ReactNode }) {
  const { site } = await params;
  const load = await loadStore(site);
  if (load.kind === "not_found") notFound();
  if (load.kind === "redirect") {
    let path = (await headers()).get("x-pathname") ?? "";
    // App-host preview paths look like /store/<old-label>/rest; keep only /rest.
    if (path.startsWith("/store/")) path = `/${path.split("/").slice(3).join("/")}`;
    permanentRedirect(`${load.to}${path && path !== "/" ? path : ""}`);
  }
  if (load.kind === "unavailable") return <StoreUnavailable reason={load.reason} store={load.store} message={load.message} />;

  const { ctx, tenantId } = load;
  const fonts = storeFonts(ctx.theme.fonts.heading, ctx.theme.fonts.body);
  const categories = (await createDbStorefrontRepo(tenantId).categories()).filter((c) => !c.parentId).map((c) => ({ name: c.name, slug: c.slug }));
  // Business plans and up, and only when the platform has Google configured.
  const googleStartUrl = ctx.features.googleSignIn ?`${env().APP_URL}/api/auth/google/start?site=${encodeURIComponent(site)}&from=${encodeURIComponent(await storefrontUrl(site, ""))}` : null;

  return (
    <div className={`sf min-h-dvh ${fonts.className}`} style={themeVars(ctx.theme, fonts)}>
      <style dangerouslySetInnerHTML={{ __html: themeRootCss(ctx.theme) }} />
      {ctx.isDraft && (
        <div className="sticky top-0 z-40 bg-amber-400 px-4 py-1.5 text-center text-xs font-semibold text-black">Draft preview: only you can see these unpublished changes</div>
      )}
      <StoreProvider
        site={site}
        basePath={ctx.basePath}
        isDraft={ctx.isDraft}
        currency={ctx.store.currency}
        storeName={ctx.store.name}
        customer={ctx.customer}
        paymentsReady={ctx.paymentsReady}
        whatsappUpdates={ctx.features.whatsappUpdates}
        googleStartUrl={googleStartUrl}
        actions={storeActions}
      >
        <StoreHeader theme={ctx.theme} storeName={ctx.store.name} logoUrl={ctx.store.logoUrl} categories={categories} />
        <main>{children}</main>
        <StoreFooter ctx={ctx} categories={categories} />
      </StoreProvider>
    </div>
  );
}
