import { requireVendor } from "@/server/auth/vendor";
import { listBrands, listCategories, listCollections } from "@/server/catalog/taxonomy";
import { CatalogView, catalogTab } from "./view";

export const metadata = { title: "Categories & brands" };

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const ctx = await requireVendor("products.manage");
  const { tab } = await searchParams;
  const t = ctx.tenant.id;
  const [categories, brands, collections] = await Promise.all([listCategories(t), listBrands(t), listCollections(t)]);
  return (
    <CatalogView
      base="/vendor"
      tab={catalogTab(tab)}
      canEdit={ctx.access === "full"}
      data={{
        categories: categories.map((c) => ({ id: c.id, name: c.name, parentId: c.parentId, description: c.description, imageUrl: c.imageUrl, sortOrder: c.sortOrder, isActive: c.isActive, productCount: c._count.products })),
        brands: brands.map((b) => ({ id: b.id, name: b.name, logoUrl: b.logoUrl, productCount: b._count.products })),
        collections: collections.map((c) => ({ id: c.id, name: c.name, description: c.description, imageUrl: c.imageUrl, isActive: c.isActive, productCount: c._count.products })),
      }}
    />
  );
}
