import { ProductsView, type ProductsSP } from "@/app/vendor/(dashboard)/products/view";
import { demoProductRows } from "@/server/demo/vendor-views";
import { pageParam } from "@/lib/url";
import { requireDemo } from "../../gate";

export const metadata = { title: "Products" };

export default async function DemoProductsPage({ searchParams }: { searchParams: Promise<ProductsSP> }) {
  const s = await requireDemo("/demo/vendor/products", "vendor");
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const { rows, total, pageSize } = demoProductRows(s, sp, page);
  return (
    <ProductsView
      base="/demo/vendor"
      sp={sp}
      rows={rows}
      total={total}
      page={page}
      pageSize={pageSize}
      categories={s.categories.map((c) => ({ id: c.id, name: c.name }))}
      currency="NGN"
      canManage
      usageLine={`${s.products.length.toLocaleString()} of 1,000 products used on your plan.`}
      exportHref={null}
    />
  );
}
