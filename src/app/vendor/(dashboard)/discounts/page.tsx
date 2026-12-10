import { requireVendor } from "@/server/auth/vendor";
import { listCoupons } from "@/server/discounts/service";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { db } from "@/server/db";
import { DiscountsView } from "./view";

export const metadata = { title: "Discounts" };

export default async function DiscountsPage() {
  const ctx = await requireVendor("discounts.manage");
  const t = ctx.tenant.id;
  const [coupons, ents, products, categories] = await Promise.all([
    listCoupons(t),
    getTenantEntitlements(t),
    db.product.findMany({ where: { tenantId: t, deletedAt: null, status: { not: "ARCHIVED" } }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 500 }),
    db.category.findMany({ where: { tenantId: t }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const enabled = ents.discounts.enabled;
  return (
    <DiscountsView
      base="/vendor"
      coupons={coupons.map((c) => ({ ...c, description: c.description ?? "" }))}
      products={products}
      categories={categories}
      currency={ctx.tenant.currency}
      enabled={enabled}
      canEdit={enabled && ctx.access === "full"}
      canBill={ctx.permissions.includes("billing.manage")}
    />
  );
}
