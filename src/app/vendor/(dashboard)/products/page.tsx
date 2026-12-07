import Link from "next/link";
import { Download, Package, Plus } from "lucide-react";
import { requireVendor } from "@/server/auth/vendor";
import { listProducts } from "@/server/catalog/products";
import { listCategories } from "@/server/catalog/taxonomy";
import { getTenantEntitlements, getUsage } from "@/server/entitlements/service";
import { hasPermission } from "@/lib/permissions";
import { formatLimit } from "@/lib/entitlements";
import { pageParam, withParams } from "@/lib/url";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, Pagination } from "@/components/ui/primitives";
import { FilterBar, SearchFilter, SelectFilter } from "@/components/app/filters";
import { ProductsTable } from "./table";
import { ImportDialog } from "./import-dialog";

export const metadata = { title: "Products" };

type SP = { q?: string; status?: string; category?: string; sort?: string; page?: string };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<SP> }) {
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
  const canManage = hasPermission(ctx.permissions, "products.manage") && ctx.access === "full";
  const filtered = Boolean(sp.q || (sp.status && sp.status !== "all") || (sp.category && sp.category !== "all"));
  const limit = ents["products.max"];

  return (
    <>
      <PageHeader
        title="Products"
        description={`${used.toLocaleString()} of ${formatLimit(limit)} products used on your plan.`}
        actions={
          <>
            <Button variant="secondary" asChild>
              <a href="/vendor/products/export" download>
                <Download /> Export
              </a>
            </Button>
            {canManage && <ImportDialog />}
            {canManage && (
              <Button asChild>
                <Link href="/vendor/products/new">
                  <Plus /> Add product
                </Link>
              </Button>
            )}
          </>
        }
      />
      <Card>
        <FilterBar>
          <SearchFilter placeholder="Search name, SKU or tag" />
          <SelectFilter
            param="status"
            label="Status"
            options={[
              { value: "all", label: "All statuses" },
              { value: "ACTIVE", label: "Active" },
              { value: "DRAFT", label: "Draft" },
              { value: "ARCHIVED", label: "Archived" },
            ]}
          />
          <SelectFilter param="category" label="Category" options={[{ value: "all", label: "All categories" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]} />
          <SelectFilter
            param="sort"
            label="Sort"
            options={[
              { value: "all", label: "Recently updated" },
              { value: "name", label: "Name A–Z" },
              { value: "oldest", label: "Oldest first" },
            ]}
          />
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState
            icon={Package}
            title={filtered ? "No products match" : "Add your first product"}
            description={filtered ? "Try another search or clear the filters." : "Products you add appear on your storefront once they're active."}
            action={
              filtered ? (
                <Button variant="secondary" asChild>
                  <Link href="/vendor/products">Clear filters</Link>
                </Button>
              ) : canManage ? (
                <Button asChild>
                  <Link href="/vendor/products/new">
                    <Plus /> Add product
                  </Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <ProductsTable rows={rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() }))} currency={ctx.tenant.currency} canManage={canManage} />
            <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => withParams("/vendor/products", sp, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}
