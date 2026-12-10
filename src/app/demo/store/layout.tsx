import { StoreProvider } from "@/components/storefront/provider";
import { StoreHeader } from "@/components/storefront/header";
import { StoreFooter } from "@/components/storefront/footer";
import { StoreUnavailable } from "@/components/storefront/unavailable";
import { themeRootCss, themeVars } from "@/components/storefront/theme-vars";
import { storeFonts } from "@/app/store/fonts";
import { DEMO_IDENTITIES } from "@/server/demo/fixtures";
import { DemoBanner } from "../demo-banner";
import { demoStore } from "./context";
import { demoStoreActions } from "./action-bundle";

export const metadata = { title: { default: "SAPOK FASHION (demo)", template: "%s · SAPOK FASHION (demo)" }, robots: { index: false, follow: false } };

export default async function DemoStoreLayout({ children }: { children: React.ReactNode }) {
  const { s, ctx, repo } = await demoStore("/");
  const who = ctx.customer ? DEMO_IDENTITIES.customer.name : s.role === "vendor" ? `${DEMO_IDENTITIES.vendor.name} (store owner)` : "a guest shopper";
  // Same as a real store: switched offline in Store settings, shoppers see the offline page (the owner's draft preview still works).
  if (!s.settings.isOnline && !ctx.isDraft)
    return (
      <>
        <DemoBanner who={who} />
        <StoreUnavailable reason="offline" store={{ name: ctx.store.name, logoUrl: ctx.store.logoUrl, contactEmail: ctx.store.contactEmail, contactPhone: ctx.store.contactPhone }} message={s.settings.offlineMessage || null} />
      </>
    );
  const fonts = storeFonts(ctx.theme.fonts.heading, ctx.theme.fonts.body);
  const categories = (await repo.categories()).map((c) => ({ name: c.name, slug: c.slug }));
  return (
    <div className={`sf min-h-dvh ${fonts.className}`} style={themeVars(ctx.theme, fonts)}>
      <style dangerouslySetInnerHTML={{ __html: themeRootCss(ctx.theme) }} />
      {ctx.isDraft ? (
        <div className="sticky top-0 z-40 bg-amber-400 px-4 py-1.5 text-center text-xs font-semibold text-black">Draft preview: only you can see these unpublished changes</div>
      ) : (
        <DemoBanner who={who} />
      )}
      <StoreProvider site="demo" basePath="/demo/store" isDemo isDraft={ctx.isDraft} googleDemo={ctx.features.googleSignIn} whatsappUpdates={ctx.features.whatsappUpdates} currency="NGN" storeName={ctx.store.name} customer={ctx.customer} paymentsReady actions={demoStoreActions}>
        <StoreHeader theme={ctx.theme} storeName={ctx.store.name} logoUrl={ctx.store.logoUrl} categories={categories} />
        <main>{children}</main>
        <StoreFooter ctx={ctx} categories={categories} />
      </StoreProvider>
    </div>
  );
}
