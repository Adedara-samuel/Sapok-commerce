import Link from "next/link";
import { FolderTree, ImageOff, Layers, Tags } from "lucide-react";
import { requireVendor } from "@/server/auth/vendor";
import { listBrands, listCategories, listCollections } from "@/server/catalog/taxonomy";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { BrandDialog, CategoryDialog, CollectionDialog, DeleteButton } from "./editors";
import { pluralize } from "@/lib/utils";

export const metadata = { title: "Categories & brands" };

const TABS = [
  { key: "categories", label: "Categories", icon: FolderTree },
  { key: "brands", label: "Brands", icon: Tags },
  { key: "collections", label: "Collections", icon: Layers },
] as const;

function Thumb({ url }: { url: string | null }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className="size-10 shrink-0 rounded-md border border-line object-cover" />
  ) : (
    <span className="grid size-10 shrink-0 place-items-center rounded-md border border-line bg-surface-2 text-faint">
      <ImageOff className="size-4" />
    </span>
  );
}

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const ctx = await requireVendor("products.manage");
  const { tab: tabRaw } = await searchParams;
  const tab = TABS.some((t) => t.key === tabRaw) ? (tabRaw as (typeof TABS)[number]["key"]) : "categories";
  const t = ctx.tenant.id;
  const [categories, brands, collections] = await Promise.all([listCategories(t), listBrands(t), listCollections(t)]);
  const nameOf = new Map(categories.map((c) => [c.id, c.name]));
  const canEdit = ctx.access === "full";

  return (
    <>
      <PageHeader
        title="Categories, brands & collections"
        description="Organise your catalogue so customers can browse and filter easily."
        actions={canEdit ? tab === "categories" ? <CategoryDialog all={categories.map((c) => ({ id: c.id, name: c.name }))} /> : tab === "brands" ? <BrandDialog /> : <CollectionDialog /> : undefined}
      />
      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-line" aria-label="Catalog sections">
        {TABS.map((x) => (
          <Link
            key={x.key}
            href={`/vendor/catalog?tab=${x.key}`}
            aria-current={tab === x.key ? "page" : undefined}
            className={`-mb-px inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${tab === x.key ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            <x.icon className="size-4" />
            {x.label}
            <span className="tabular rounded-full bg-surface-2 px-1.5 text-xs text-muted">{x.key === "categories" ? categories.length : x.key === "brands" ? brands.length : collections.length}</span>
          </Link>
        ))}
      </nav>
      <Card>
        {tab === "categories" &&
          (categories.length === 0 ? (
            <EmptyState icon={FolderTree} title="No categories yet" description="Categories become your store's main navigation, e.g. Dresses, Shoes, Bags." action={canEdit ? <CategoryDialog all={[]} /> : undefined} />
          ) : (
            <ul className="divide-y divide-line">
              {categories.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                  <Thumb url={c.imageUrl} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-medium text-ink">
                      {c.parentId && <span className="font-normal text-muted">{nameOf.get(c.parentId)} /</span>}
                      {c.name}
                      {!c.isActive && <Badge>Hidden</Badge>}
                    </div>
                    <div className="text-xs text-muted">{pluralize(c._count.products, "product")}</div>
                  </div>
                  {canEdit && (
                    <div className="flex items-center">
                      <CategoryDialog category={{ id: c.id, name: c.name, parentId: c.parentId, description: c.description, imageUrl: c.imageUrl, sortOrder: c.sortOrder, isActive: c.isActive }} all={categories.map((x) => ({ id: x.id, name: x.name }))} />
                      <DeleteButton kind="category" id={c.id} name={c.name} count={c._count.products} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ))}
        {tab === "brands" &&
          (brands.length === 0 ? (
            <EmptyState icon={Tags} title="No brands yet" description="Add brands if you sell products from several makers. Customers can filter by brand." action={canEdit ? <BrandDialog /> : undefined} />
          ) : (
            <ul className="divide-y divide-line">
              {brands.map((b) => (
                <li key={b.id} className="flex items-center gap-3 px-5 py-3">
                  <Thumb url={b.logoUrl} />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-ink">{b.name}</div>
                    <div className="text-xs text-muted">{pluralize(b._count.products, "product")}</div>
                  </div>
                  {canEdit && (
                    <div className="flex items-center">
                      <BrandDialog brand={{ id: b.id, name: b.name, logoUrl: b.logoUrl }} />
                      <DeleteButton kind="brand" id={b.id} name={b.name} count={b._count.products} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ))}
        {tab === "collections" &&
          (collections.length === 0 ? (
            <EmptyState icon={Layers} title="No collections yet" description="Collections highlight curated groups of products on your storefront." action={canEdit ? <CollectionDialog /> : undefined} />
          ) : (
            <ul className="divide-y divide-line">
              {collections.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                  <Thumb url={c.imageUrl} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-medium text-ink">
                      {c.name}
                      {!c.isActive && <Badge>Hidden</Badge>}
                    </div>
                    <div className="text-xs text-muted">{pluralize(c._count.products, "product")}</div>
                  </div>
                  {canEdit && (
                    <div className="flex items-center">
                      <CollectionDialog collection={{ id: c.id, name: c.name, description: c.description, imageUrl: c.imageUrl, isActive: c.isActive }} />
                      <DeleteButton kind="collection" id={c.id} name={c.name} count={c._count.products} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ))}
      </Card>
    </>
  );
}
