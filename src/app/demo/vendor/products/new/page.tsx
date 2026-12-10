import { NewProductView } from "@/app/vendor/(dashboard)/products/view";
import { emptyProductDraft } from "@/app/vendor/(dashboard)/products/product-draft";
import { demoTaxonomy } from "@/server/demo/vendor-views";
import { requireDemo } from "../../../gate";

export const metadata = { title: "Add product" };

export default async function DemoNewProductPage() {
  const s = await requireDemo("/demo/vendor/products/new", "vendor");
  return <NewProductView base="/demo/vendor" draft={emptyProductDraft()} currency="NGN" taxonomy={demoTaxonomy(s)} storeUrl="/demo/store" blocked={s.products.length >= 1000 ? "limit" : null} canBill />;
}
