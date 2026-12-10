import { InventoryView, type InventorySP } from "@/app/vendor/(dashboard)/inventory/view";
import { demoInventory, demoStockMoves } from "@/server/demo/vendor-views";
import { pageParam } from "@/lib/url";
import { requireDemo } from "../../gate";

export const metadata = { title: "Inventory" };

export default async function DemoInventoryPage({ searchParams }: { searchParams: Promise<InventorySP> }) {
  const s = await requireDemo("/demo/vendor/inventory", "vendor");
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const inv = demoInventory(s, sp, page);
  return <InventoryView base="/demo/vendor" sp={sp} rows={inv.rows} counts={inv.counts} total={inv.total} page={page} pageSize={inv.pageSize} moves={demoStockMoves(s)} canAdjust />;
}
