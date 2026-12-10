import { requireVendor } from "@/server/auth/vendor";
import { listBrands, listCategories, listCollections } from "@/server/catalog/taxonomy";
import { primaryStoreUrl } from "@/server/tenancy/domains";
import { getTenantEntitlements, getUsage } from "@/server/entitlements/service";
import { withinLimit } from "@/lib/entitlements";
import { NewProductView } from "../view";
import { emptyProductDraft } from "../product-draft";

export const metadata = { title: "Add product" };

export default async function NewProductPage() {
  const ctx = await requireVendor("products.manage");
  const t = ctx.tenant.id;
  const [categories, brands, collections, storeUrl, ents, used] = await Promise.all([listCategories(t), listBrands(t), listCollections(t), primaryStoreUrl(t), getTenantEntitlements(t), getUsage(t, "products.max")]);
  return (
    <NewProductView
      base="/vendor"
      draft={emptyProductDraft()}
      currency={ctx.tenant.currency}
      taxonomy={{ categories: categories.map((c) => ({ id: c.id, name: c.name })), brands: brands.map((b) => ({ id: b.id, name: b.name })), collections: collections.map((c) => ({ id: c.id, name: c.name })) }}
      storeUrl={storeUrl}
      blocked={ctx.access !== "full" ? "inactive" : !withinLimit(ents["products.max"], used) ? "limit" : null}
      canBill={ctx.permissions.includes("billing.manage")}
    />
  );
}
