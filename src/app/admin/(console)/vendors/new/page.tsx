import { requirePlatformUser } from "@/server/auth/platform";
import { listPlans } from "@/server/billing/plans";
import { getPlatformSettings } from "@/server/platform/settings";
import { env, integrations } from "@/server/env";
import { formatMoney } from "@/lib/money";
import { PageHeader } from "@/components/ui/primitives";
import { CreateVendorForm } from "./form";

export const metadata = { title: "Create vendor" };

export default async function NewVendorPage() {
  await requirePlatformUser(["SUPER_ADMIN", "PLATFORM_ADMIN"]);
  const [plans, settings] = await Promise.all([listPlans({ activeOnly: true }), getPlatformSettings()]);
  return (
    <>
      <PageHeader title="Create vendor" description="Provision a store, its owner account, license and starter template in one step." back={{ href: "/admin/vendors", label: "Vendors" }} />
      <CreateVendorForm
        rootDomain={env().ROOT_DOMAIN}
        emailConfigured={integrations().email}
        approvalRequired={settings.vendorApprovalRequired}
        plans={plans.map((p) => {
          const monthly = p.prices.find((x) => x.interval === "MONTHLY" && x.isActive) ?? p.prices.find((x) => x.isActive);
          return {
            id: p.id,
            name: p.name,
            trialDays: p.trialDays,
            priceLabel: monthly ? `${formatMoney(monthly.amountMinor, p.currency)}${monthly.interval === "MONTHLY" ? "/mo" : monthly.interval === "QUARTERLY" ? "/qtr" : "/yr"}` : "Custom pricing",
          };
        })}
      />
    </>
  );
}
