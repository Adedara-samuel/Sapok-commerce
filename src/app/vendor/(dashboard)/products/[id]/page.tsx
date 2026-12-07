import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requireVendor } from "@/server/auth/vendor";
import { getProductForEdit } from "@/server/catalog/products";
import { listBrands, listCategories, listCollections } from "@/server/catalog/taxonomy";
import { primaryStoreUrl } from "@/server/tenancy/domains";
import { PRODUCT_STATUS, statusOf } from "@/lib/status";
import { Badge, Notice, PageHeader } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { ProductForm } from "../product-form";
import type { ProductDraft } from "../product-draft";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireVendor("products.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = ctx.tenant.id;
  const [p, categories, brands, collections, storeUrl] = await Promise.all([getProductForEdit(t, id), listCategories(t), listBrands(t), listCollections(t), primaryStoreUrl(t)]);
  if (!p) notFound();

  const draft: ProductDraft = {
    id: p.id,
    name: p.name,
    slug: p.slug,
    type: p.type,
    status: p.status,
    shortDescription: p.shortDescription ?? "",
    description: p.description ?? "",
    specifications: Array.isArray(p.specifications) ? (p.specifications as { label: string; value: string }[]) : [],
    categoryId: p.categoryId,
    brandId: p.brandId,
    tags: p.tags,
    isFeatured: p.isFeatured,
    options: Array.isArray(p.options) ? (p.options as { name: string; values: string[] }[]) : [],
    variants: p.variants.map((v) => ({
      id: v.id,
      title: v.title,
      optionValues: (v.optionValues as Record<string, string> | null) ?? {},
      sku: v.sku ?? "",
      priceMinor: v.priceMinor,
      compareAtMinor: v.compareAtMinor,
      costMinor: v.costMinor,
      trackInventory: v.trackInventory,
      allowBackorder: v.allowBackorder,
      lowStockThreshold: v.lowStockThreshold,
      initialStock: 0,
      onHand: v.inventory.reduce((s, l) => s + l.onHand, 0),
    })),
    images: p.images.map((i) => ({ url: i.url, publicId: i.publicId, alt: i.alt })),
    seoTitle: p.seoTitle ?? "",
    seoDescription: p.seoDescription ?? "",
    collectionIds: p.collections.map((c) => c.collectionId),
  };
  const st = statusOf(PRODUCT_STATUS, p.status);
  const canEdit = ctx.permissions.includes("products.manage") && ctx.access === "full";

  return (
    <>
      <PageHeader
        title={p.name}
        meta={<Badge tone={st.tone}>{st.label}</Badge>}
        back={{ href: "/vendor/products", label: "Products" }}
        actions={
          storeUrl && p.status === "ACTIVE" ? (
            <Button variant="secondary" asChild>
              <a href={`${storeUrl}/products/${p.slug}`} target="_blank" rel="noreferrer">
                View in store <ExternalLink />
              </a>
            </Button>
          ) : undefined
        }
      />
      {!canEdit && (
        <Notice tone="info" className="mb-6">
          {ctx.access !== "full" ? "Your subscription is not active, so products are read-only." : "You can view this product but not edit it."}
        </Notice>
      )}
      <fieldset disabled={!canEdit} className="min-w-0">
        <ProductForm
          initial={draft}
          currency={ctx.tenant.currency}
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          brands={brands.map((b) => ({ id: b.id, name: b.name }))}
          collections={collections.map((c) => ({ id: c.id, name: c.name }))}
          storeProductBase={storeUrl ? `${storeUrl}/products` : null}
        />
      </fieldset>
    </>
  );
}
