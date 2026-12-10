import Link from "next/link";
import { Download, ExternalLink, Package, Plus } from "lucide-react";
import { PRODUCT_STATUS, statusOf } from "@/lib/status";
import { withParams } from "@/lib/url";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState, Notice, PageHeader, Pagination } from "@/components/ui/primitives";
import { FilterBar, SearchFilter, SelectFilter } from "@/components/app/filters";
import { ProductsTable, type ProductRow } from "./table";
import { ImportDialog } from "./import-dialog";
import { ProductForm } from "./product-form";
import type { ProductDraft } from "./product-draft";

export type ProductsSP = { q?: string; status?: string; category?: string; sort?: string; page?: string };

export function ProductsView({ base, sp, rows, total, page, pageSize, categories, currency, canManage, usageLine, exportHref }: { base: string; sp: ProductsSP; rows: ProductRow[]; total: number; page: number; pageSize: number; categories: { id: string; name: string }[]; currency: string; canManage: boolean; usageLine: string; exportHref: string | null }) {
  const filtered = Boolean(sp.q || (sp.status && sp.status !== "all") || (sp.category && sp.category !== "all"));
  return (
    <>
      <PageHeader
        title="Products"
        description={usageLine}
        actions={
          <>
            {exportHref && (
              <Button variant="secondary" asChild>
                <a href={exportHref} download>
                  <Download /> Export
                </a>
              </Button>
            )}
            {canManage && <ImportDialog />}
            {canManage && (
              <Button asChild>
                <Link href={`${base}/products/new`}>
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
                  <Link href={`${base}/products`}>Clear filters</Link>
                </Button>
              ) : canManage ? (
                <Button asChild>
                  <Link href={`${base}/products/new`}>
                    <Plus /> Add product
                  </Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <ProductsTable rows={rows} currency={currency} canManage={canManage} />
            <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => withParams(`${base}/products`, sp, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}

type Taxonomy = { categories: { id: string; name: string }[]; brands: { id: string; name: string }[]; collections: { id: string; name: string }[] };

export function EditProductView({ base, draft, currency, taxonomy, storeUrl, canEdit, readOnlyReason }: { base: string; draft: ProductDraft; currency: string; taxonomy: Taxonomy; storeUrl: string | null; canEdit: boolean; readOnlyReason: string }) {
  const st = statusOf(PRODUCT_STATUS, draft.status);
  return (
    <>
      <PageHeader
        title={draft.name}
        meta={<Badge tone={st.tone}>{st.label}</Badge>}
        back={{ href: `${base}/products`, label: "Products" }}
        actions={
          storeUrl && draft.status === "ACTIVE" ? (
            <Button variant="secondary" asChild>
              <a href={`${storeUrl}/products/${draft.slug}`} target="_blank" rel="noreferrer">
                View in store <ExternalLink />
              </a>
            </Button>
          ) : undefined
        }
      />
      {!canEdit && (
        <Notice tone="info" className="mb-6">
          {readOnlyReason}
        </Notice>
      )}
      <fieldset disabled={!canEdit} className="min-w-0">
        <ProductForm initial={draft} currency={currency} {...taxonomy} storeProductBase={storeUrl ? `${storeUrl}/products` : null} />
      </fieldset>
    </>
  );
}

export function NewProductView({ base, draft, currency, taxonomy, storeUrl, blocked, canBill }: { base: string; draft: ProductDraft; currency: string; taxonomy: Taxonomy; storeUrl: string | null; blocked: "inactive" | "limit" | null; canBill: boolean }) {
  return (
    <>
      <PageHeader title="Add product" back={{ href: `${base}/products`, label: "Products" }} />
      {blocked === "inactive" ? (
        <Notice tone="warning" title="Your subscription is not active">
          Renew your plan to add products.
        </Notice>
      ) : blocked === "limit" ? (
        <Notice
          tone="warning"
          title="You've reached your plan's product limit"
          action={
            canBill ? (
              <Button size="sm" asChild>
                <a href={`${base}/billing`}>Upgrade plan</a>
              </Button>
            ) : undefined
          }
        >
          Archive products you no longer sell, or upgrade to add more.
        </Notice>
      ) : (
        <ProductForm initial={draft} currency={currency} {...taxonomy} storeProductBase={storeUrl ? `${storeUrl}/products` : null} />
      )}
    </>
  );
}
