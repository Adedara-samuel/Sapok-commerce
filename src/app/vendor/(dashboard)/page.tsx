import { redirect } from "next/navigation";
import { requireVendor } from "@/server/auth/vendor";
import { vendorDashboard } from "@/server/analytics/vendor";
import { getPaymentConfigSafe } from "@/server/store/settings";
import { db } from "@/server/db";
import { hasPermission } from "@/lib/permissions";
import { DashboardView } from "./dashboard-view";

export const metadata = { title: "Dashboard" };

const FALLBACK: [string, string][] = [
  ["orders.view", "/vendor/orders"],
  ["products.view", "/vendor/products"],
  ["customers.view", "/vendor/customers"],
  ["theme.manage", "/vendor/store/templates"],
  ["billing.manage", "/vendor/billing"],
];

export default async function VendorDashboardPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const ctx = await requireVendor();
  if (!hasPermission(ctx.permissions, "dashboard.view")) {
    const next = FALLBACK.find(([p]) => ctx.permissions.includes(p));
    redirect(next?.[1] ?? "/vendor/support");
  }
  const { days: daysRaw } = await searchParams;
  const days = [7, 30, 90].includes(Number(daysRaw)) ? Number(daysRaw) : 30;
  const t = ctx.tenant;
  const [d, payments, store, zones] = await Promise.all([
    vendorDashboard(t.id, days),
    getPaymentConfigSafe(t.id),
    db.store.findUnique({ where: { tenantId: t.id }, select: { logoUrl: true, isOnline: true } }),
    db.deliveryZone.count({ where: { tenantId: t.id, isActive: true } }),
  ]);

  const checklist = [
    { done: Boolean(store?.logoUrl), label: "Add your logo and store details", href: "/vendor/settings" },
    { done: d.productCount > 0, label: "Add your first product", href: "/vendor/products/new" },
    { done: zones > 0, label: "Set delivery zones and fees", href: "/vendor/delivery" },
    { done: Boolean(payments?.hasSecret && payments.isEnabled), label: "Connect your Paystack account to get paid", href: "/vendor/payments" },
    { done: Boolean(store?.isOnline), label: "Put your store online", href: "/vendor/settings" },
  ];

  return (
    <DashboardView
      base="/vendor"
      firstName={ctx.user.name.split(" ")[0]}
      businessName={t.businessName}
      currency={t.currency}
      days={days}
      checklist={checklist}
      d={{ ...d, recentOrders: d.recentOrders.map((o) => ({ id: o.id, orderNumber: o.orderNumber, customerName: o.customer.name, placedAt: o.placedAt, status: o.status, totalMinor: o.totalMinor, currency: o.currency })) }}
    />
  );
}
