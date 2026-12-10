import type { Metadata } from "next";
import Link from "next/link";
import { requireVendor } from "@/server/auth/vendor";
import { primaryStoreUrl } from "@/server/tenancy/domains";
import { getPlatformSettings } from "@/server/platform/settings";
import { AppShell } from "@/components/app/shell";
import { LICENSE_LABEL } from "@/lib/licensing";
import { formatDate } from "@/lib/utils";
import { vendorLogoutAction } from "../actions";
import { VendorKitProvider } from "@/components/app/vendor-kit";
import { realVendorKit } from "../real-kit";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · Oja" }, robots: { index: false } };

function Banner({ tone, children }: { tone: "warning" | "danger" | "info"; children: React.ReactNode }) {
  const cls = { warning: "bg-warning-soft text-warning border-warning/30", danger: "bg-danger-soft text-danger-strong border-danger-strong/25", info: "bg-info-soft text-info border-info/25" }[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`border-b px-4 py-2.5 text-center text-[13px] font-medium sm:px-6 [&_a]:underline ${cls}`}>
      {children}
    </div>
  );
}

export default async function VendorLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireVendor();
  const [storeUrl, settings] = await Promise.all([primaryStoreUrl(ctx.tenant.id), getPlatformSettings()]);
  const l = ctx.license;
  const canBill = ctx.permissions.includes("billing.manage");
  const daysLeft = l?.expiresAt ? Math.ceil((l.expiresAt.getTime() - Date.now()) / 86_400_000) : null;

  let banner: React.ReactNode = null;
  if (settings.maintenanceMode) banner = <Banner tone="info">{settings.maintenanceMessage}</Banner>;
  else if (ctx.tenant.status === "SUSPENDED") banner = <Banner tone="danger">Your store has been suspended by SAPOK TECH. Your data is safe. <Link href="/vendor/support">Contact support</Link>.</Banner>;
  else if (ctx.tenant.status === "PENDING") banner = <Banner tone="info">Your store is awaiting approval from SAPOK TECH. You can set it up now; it will go live once approved.</Banner>;
  else if (l?.status === "EXPIRED" || l?.status === "CANCELLED")
    banner = (
      <Banner tone="danger">
        Your subscription is {LICENSE_LABEL[l.status].toLowerCase()} and your storefront is offline. Your data is safe and read-only.{" "}
        {canBill ? <Link href="/vendor/billing">Renew now</Link> : "Ask the store owner to renew."}
      </Banner>
    );
  else if (l?.status === "GRACE_PERIOD")
    banner = (
      <Banner tone="warning">
        Your subscription payment is overdue. Your store stays online until {formatDate(l.graceEndsAt)}. {canBill && <Link href="/vendor/billing">Pay now</Link>}
      </Banner>
    );
  else if (l?.status === "TRIAL" && daysLeft != null && daysLeft <= 7)
    banner = (
      <Banner tone="info">
        Your free trial ends in {Math.max(0, daysLeft)} day{daysLeft === 1 ? "" : "s"}. {canBill && <Link href="/vendor/billing">Choose a plan</Link>}
      </Banner>
    );

  return (
    <AppShell
      area="vendor"
      base="/vendor"
      user={{ name: ctx.user.name, email: ctx.user.email, subtitle: `${ctx.tenant.businessName} · ${ctx.roleName}` }}
      permissions={ctx.permissions}
      storeUrl={storeUrl}
      signOut={vendorLogoutAction}
      banner={banner}
    >
      <VendorKitProvider kit={realVendorKit}>{children}</VendorKitProvider>
    </AppShell>
  );
}
