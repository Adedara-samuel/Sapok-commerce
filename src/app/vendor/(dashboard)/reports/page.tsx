import { requireVendor } from "@/server/auth/vendor";
import { vendorReports } from "@/server/analytics/reports";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { parseRange } from "@/lib/range";
import { ReportsView } from "./view";

export const metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const ctx = await requireVendor("dashboard.view");
  const range = parseRange(await searchParams, 30);
  const ents = await getTenantEntitlements(ctx.tenant.id);
  const r = await vendorReports(ctx.tenant.id, range, { advanced: ents["analytics.advanced"].enabled });
  return (
    <ReportsView
      base="/vendor"
      range={range}
      r={r}
      currency={ctx.tenant.currency}
      canBill={ctx.permissions.includes("billing.manage")}
      exportHref={ents["reports.export"].enabled && ctx.permissions.includes("orders.view") ? `/vendor/orders/export?payment=PAID&from=${range.fromYmd}&to=${range.toYmd}` : null}
    />
  );
}
