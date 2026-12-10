import { requireVendor } from "@/server/auth/vendor";
import { listProducts } from "@/server/catalog/products";
import { listCategories } from "@/server/catalog/taxonomy";
import { getTenantEntitlements, getUsage } from "@/server/entitlements/service";
import { hasPermission } from "@/lib/permissions";
import { formatLimit } from "@/lib/entitlements";
import { pageParam } from "@/lib/url";
import { ProductsView, type ProductsSP } from "./view";

export const metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<ProductsSP> }) {
  const ctx = await requireVendor("products.view");
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const t = ctx.tenant.id;
  const [{ rows, total, pageSize }, categories, ents, used] = await Promise.all([
    listProducts(t, { search: sp.q, status: sp.status, categoryId: sp.category, sort: sp.sort, page }),
    listCategories(t),
    getTenantEntitlements(t),
    getUsage(t, "products.max"),
  ]);
  return (
    <ProductsView
      base="/vendor"
      sp={sp}
      page={page}
      total={total}
      pageSize={pageSize}
      rows={rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() }))}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      currency={ctx.tenant.currency}
      canManage={hasPermission(ctx.permissions, "products.manage") && ctx.access === "full"}
      usageLine={`${used.toLocaleString()} of ${formatLimit(ents["products.max"])} products used on your plan.`}
      exportHref="/vendor/products/export"
    />
  );
}
