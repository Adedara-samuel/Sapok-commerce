import { DiscountsView } from "@/app/vendor/(dashboard)/discounts/view";
import { demoCoupons } from "@/server/demo/vendor-views";
import { requireDemo } from "../../gate";

export const metadata = { title: "Discounts" };

export default async function DemoDiscountsPage() {
  const s = await requireDemo("/demo/vendor/discounts", "vendor");
  return (
    <DiscountsView
      base="/demo/vendor"
      coupons={demoCoupons(s)}
      products={s.products.filter((p) => p.status !== "ARCHIVED").map((p) => ({ id: p.id, name: p.name })).sort((a, b) => a.name.localeCompare(b.name))}
      categories={s.categories.map((c) => ({ id: c.id, name: c.name }))}
      currency="NGN"
      enabled
      canEdit
      canBill
    />
  );
}
