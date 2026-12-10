import { AppShell } from "@/components/app/shell";
import { VendorKitProvider } from "@/components/app/vendor-kit";
import { DEMO_IDENTITIES } from "@/server/demo/fixtures";
import { requireDemo } from "../gate";
import { DemoBanner } from "../demo-banner";
import { demoSignOutAction } from "../actions";
import { demoVendorKit } from "./demo-kit";

export const metadata = { title: { default: "SAPOK FASHION dashboard (demo)", template: "%s · Demo" }, robots: { index: false, follow: false } };

/** The full vendor dashboard, exactly as a store owner sees it, running on the visitor's private sample store. */
export default async function DemoVendorLayout({ children }: { children: React.ReactNode }) {
  await requireDemo("/demo/vendor", "vendor");
  const me = DEMO_IDENTITIES.vendor;
  return (
    <>
      <DemoBanner who={`${me.name} (store owner)`} />
      <AppShell area="vendor" base="/demo/vendor" user={{ name: me.name, email: me.email, subtitle: "SAPOK FASHION · Store Owner" }} storeUrl="/demo/store" signOut={demoSignOutAction}>
        <VendorKitProvider kit={demoVendorKit}>{children}</VendorKitProvider>
      </AppShell>
    </>
  );
}
