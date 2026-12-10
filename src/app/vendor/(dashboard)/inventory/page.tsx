import { requireVendor } from "@/server/auth/vendor";
import { inventoryOverview, stockMovements } from "@/server/inventory/service";
import { pageParam } from "@/lib/url";
import { InventoryView, type InventorySP } from "./view";

export const metadata = { title: "Inventory" };

export default async function InventoryPage({ searchParams }: { searchParams: Promise<InventorySP> }) {
  const ctx = await requireVendor("inventory.manage");
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const [inv, moves] = await Promise.all([inventoryOverview(ctx.tenant.id, { search: sp.q, filter: sp.filter, page }), stockMovements(ctx.tenant.id, undefined, 15)]);
  return (
    <InventoryView
      base="/vendor"
      sp={sp}
      rows={inv.rows}
      counts={inv.counts}
      total={inv.total}
      page={page}
      pageSize={inv.pageSize}
      canAdjust={ctx.access === "full"}
      moves={moves.map((m) => ({ id: m.id, createdAt: m.createdAt, productName: m.variant.product.name, variantTitle: m.variant.title, type: m.type, quantity: m.quantity, onHandAfter: m.onHandAfter, reason: m.reason }))}
    />
  );
}
