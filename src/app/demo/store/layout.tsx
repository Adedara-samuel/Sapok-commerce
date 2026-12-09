import { StoreProvider } from "@/components/storefront/provider";
import { StoreHeader } from "@/components/storefront/header";
import { StoreFooter } from "@/components/storefront/footer";
import { themeRootCss, themeVars } from "@/components/storefront/theme-vars";
import { storeFonts } from "@/app/store/fonts";
import { DEMO_IDENTITIES } from "@/server/demo/fixtures";
import { DemoBanner } from "../demo-banner";
import { demoStore } from "./context";
import { demoStoreActions } from "./action-bundle";

export const metadata = { title: { default: "SAPOK FASHION (demo)", template: "%s · SAPOK FASHION (demo)" }, robots: { index: false, follow: false } };

export default async function DemoStoreLayout({ children }: { children: React.ReactNode }) {
  const { ctx, repo } = await demoStore("/");
  const fonts = storeFonts(ctx.theme.fonts.heading, ctx.theme.fonts.body);
  const categories = (await repo.categories()).map((c) => ({ name: c.name, slug: c.slug }));
  return (
    <div className={`sf min-h-dvh ${fonts.className}`} style={themeVars(ctx.theme, fonts)}>
      <style dangerouslySetInnerHTML={{ __html: themeRootCss(ctx.theme) }} />
      <DemoBanner who={ctx.customer ? DEMO_IDENTITIES.customer.name : "a guest shopper"} />
      <StoreProvider site="demo" basePath="/demo/store" isDemo googleDemo={ctx.features.googleSignIn} whatsappUpdates={ctx.features.whatsappUpdates} currency="NGN" storeName={ctx.store.name} customer={ctx.customer} paymentsReady actions={demoStoreActions}>
        <StoreHeader theme={ctx.theme} storeName={ctx.store.name} logoUrl={null} categories={categories} />
        <main>{children}</main>
        <StoreFooter ctx={ctx} categories={categories} />
      </StoreProvider>
    </div>
  );
}
