import { requireVendor } from "@/server/auth/vendor";
import { listBrands, listCategories, listCollections } from "@/server/catalog/taxonomy";
import { primaryStoreUrl } from "@/server/tenancy/domains";
import { getTenantEntitlements, getUsage } from "@/server/entitlements/service";
import { withinLimit } from "@/lib/entitlements";
import { Button } from "@/components/ui/button";
import { Notice, PageHeader } from "@/components/ui/primitives";
import { ProductForm } from "../product-form";
import { emptyProductDraft } from "../product-draft";

export const metadata = { title: "Add product" };

export default async function NewProductPage() {
  const ctx = await requireVendor("products.manage");
  const t = ctx.tenant.id;
  const [categories, brands, collections, storeUrl, ents, used] = await Promise.all([listCategories(t), listBrands(t), listCollections(t), primaryStoreUrl(t), getTenantEntitlements(t), getUsage(t, "products.max")]);
  const atLimit = !withinLimit(ents["products.max"], used);
  return (
    <>
      <PageHeader title="Add product" back={{ href: "/vendor/products", label: "Products" }} />
      {ctx.access !== "full" ? (
        <Notice tone="warning" title="Your subscription is not active">
          Renew your plan to add products.
        </Notice>
      ) : atLimit ? (
        <Notice
          tone="warning"
          title="You've reached your plan's product limit"
          action={
            ctx.permissions.includes("billing.manage") ? (
              <Button size="sm" asChild>
                <a href="/vendor/billing">Upgrade plan</a>
              </Button>
            ) : undefined
          }
        >
          Archive products you no longer sell, or upgrade to add more.
        </Notice>
      ) : (
        <ProductForm
          initial={emptyProductDraft()}
          currency={ctx.tenant.currency}
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          brands={brands.map((b) => ({ id: b.id, name: b.name }))}
          collections={collections.map((c) => ({ id: c.id, name: c.name }))}
          storeProductBase={storeUrl ? `${storeUrl}/products` : null}
        />
      )}
    </>
  );
}
