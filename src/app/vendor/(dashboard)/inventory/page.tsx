import Link from "next/link";
import { Boxes, ImageOff } from "lucide-react";
import { requireVendor } from "@/server/auth/vendor";
import { inventoryOverview, stockMovements } from "@/server/inventory/service";
import { formatDateTime, titleCase } from "@/lib/utils";
import { pageParam, withParams } from "@/lib/url";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Pagination, StatCard } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { FilterBar, SearchFilter, SelectFilter } from "@/components/app/filters";
import { AdjustStockDialog } from "./adjust-dialog";

export const metadata = { title: "Inventory" };

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; page?: string }> }) {
  const ctx = await requireVendor("inventory.manage");
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const [inv, moves] = await Promise.all([inventoryOverview(ctx.tenant.id, { search: sp.q, filter: sp.filter, page }), stockMovements(ctx.tenant.id, undefined, 15)]);
  const canAdjust = ctx.access === "full";

  return (
    <>
      <PageHeader title="Inventory" description="Available = on hand minus units held for customers who are still paying. You can never sell more than is available." />
      <section className="mb-6 grid grid-cols-3 gap-3">
        <StatCard label="Tracked items" value={inv.counts.all.toLocaleString()} href="/vendor/inventory" />
        <StatCard label="Low stock" value={inv.counts.low.toLocaleString()} href="/vendor/inventory?filter=low" />
        <StatCard label="Out of stock" value={inv.counts.out.toLocaleString()} href="/vendor/inventory?filter=out" />
      </section>
      <Card>
        <FilterBar>
          <SearchFilter placeholder="Search products" />
          <SelectFilter
            param="filter"
            label="Stock level"
            options={[
              { value: "all", label: "All items" },
              { value: "low", label: "Low stock" },
              { value: "out", label: "Out of stock" },
            ]}
          />
        </FilterBar>
        {inv.rows.length === 0 ? (
          <EmptyState icon={Boxes} title={sp.q || sp.filter ? "Nothing matches" : "No tracked stock yet"} description="Products with stock tracking turned on appear here." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>Item</TH>
                  <TH>SKU</TH>
                  <TH className="text-right">On hand</TH>
                  <TH className="text-right">Reserved</TH>
                  <TH className="text-right">Available</TH>
                  <TH>Status</TH>
                  {canAdjust && <TH className="text-right">Action</TH>}
                </tr>
              </THead>
              <tbody>
                {inv.rows.map((r) => (
                  <TR key={r.variantId}>
                    <TD>
                      <Link href={`/vendor/products/${r.productId}`} className="flex items-center gap-3">
                        {r.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={r.image} alt="" className="size-9 shrink-0 rounded-md border border-line object-cover" />
                        ) : (
                          <span className="grid size-9 shrink-0 place-items-center rounded-md border border-line bg-surface-2 text-faint"><ImageOff className="size-4" /></span>
                        )}
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink hover:underline">{r.productName}</span>
                          {r.title !== "Default" && <span className="block text-xs text-muted">{r.title}</span>}
                        </span>
                      </Link>
                    </TD>
                    <TD className="font-mono text-xs text-muted">{r.sku ?? "—"}</TD>
                    <TD className="tabular text-right">{r.onHand}</TD>
                    <TD className="tabular text-right text-muted">{r.reserved || "—"}</TD>
                    <TD className="tabular text-right font-medium">{r.available}</TD>
                    <TD>
                      {r.state === "out" ? <Badge tone="danger">Out of stock</Badge> : r.state === "low" ? <Badge tone="warning">Low · alert at {r.threshold}</Badge> : <Badge tone="success">In stock</Badge>}
                    </TD>
                    {canAdjust && (
                      <TD className="text-right">
                        <AdjustStockDialog variantId={r.variantId} label={`${r.productName}${r.title !== "Default" ? ` · ${r.title}` : ""}`} onHand={r.onHand} reserved={r.reserved} />
                      </TD>
                    )}
                  </TR>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={inv.pageSize} total={inv.total} hrefFor={(p) => withParams("/vendor/inventory", sp, { page: p })} />
          </>
        )}
      </Card>

      <Card className="mt-6">
        <CardHeader title="Recent stock movements" description="Every change to stock is recorded: sales, restocks, reservations and corrections." />
        {moves.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted">No stock movements yet.</p>
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>When</TH>
                <TH>Item</TH>
                <TH>Type</TH>
                <TH className="text-right">Change</TH>
                <TH className="text-right">On hand after</TH>
                <TH>Note</TH>
              </tr>
            </THead>
            <tbody>
              {moves.map((m) => (
                <TR key={m.id}>
                  <TD className="whitespace-nowrap text-muted">{formatDateTime(m.createdAt)}</TD>
                  <TD>
                    {m.variant.product.name}
                    {m.variant.title !== "Default" && <span className="text-muted"> · {m.variant.title}</span>}
                  </TD>
                  <TD>{titleCase(m.type)}</TD>
                  <TD className={`tabular text-right font-medium ${m.quantity > 0 ? "text-success" : "text-danger-strong"}`}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</TD>
                  <TD className="tabular text-right">{m.onHandAfter}</TD>
                  <TD className="max-w-[260px] truncate text-ink-2">{m.reason ?? "—"}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
