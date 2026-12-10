"use client";

import * as React from "react";
import Link from "next/link";
import { Archive, ChevronDown, Eye, EyeOff, ImageOff, Percent, Star, StarOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { Dialog, DialogClose, DialogContent, Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger, ConfirmDialog } from "@/components/ui/overlay";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { useAction } from "@/components/app/use-action";
import { formatMoney } from "@/lib/money";
import { PRODUCT_STATUS, statusOf } from "@/lib/status";
import { formatDate } from "@/lib/utils";
import { useVendorKit } from "@/components/app/vendor-kit";

export type ProductRow = {
  id: string;
  name: string;
  status: string;
  isFeatured: boolean;
  category: string | null;
  image: string | null;
  variantCount: number;
  minPrice: number;
  maxPrice: number;
  sku: string | null;
  stock: number;
  tracked: boolean;
  lowStock: boolean;
  updatedAt: string;
};

export function ProductsTable({ rows, currency, canManage }: { rows: ProductRow[]; currency: string; canManage: boolean }) {
  const { actions: { bulkProductsAction }, base } = useVendorKit();
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [priceOpen, setPriceOpen] = React.useState(false);
  const [pct, setPct] = React.useState("10");
  const { run, pending } = useAction(bulkProductsAction, { onSuccess: () => { setSelected(new Set()); setPriceOpen(false); } });
  React.useEffect(() => setSelected(new Set()), [rows]);

  const ids = [...selected];
  const all = rows.length > 0 && selected.size === rows.length;
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <>
      {canManage && selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-brand-soft/40 px-4 py-2 text-sm">
          <span className="font-medium text-ink">{selected.size} selected</span>
          <Dropdown>
            <DropdownTrigger asChild>
              <Button variant="secondary" size="sm" loading={pending}>
                Bulk actions <ChevronDown />
              </Button>
            </DropdownTrigger>
            <DropdownContent align="start">
              <DropdownItem onSelect={() => run(ids, { kind: "status", status: "ACTIVE" })}><Eye /> Publish (active)</DropdownItem>
              <DropdownItem onSelect={() => run(ids, { kind: "status", status: "DRAFT" })}><EyeOff /> Unpublish (draft)</DropdownItem>
              <DropdownItem onSelect={() => run(ids, { kind: "status", status: "ARCHIVED" })}><Archive /> Archive</DropdownItem>
              <DropdownSeparator />
              <DropdownItem onSelect={() => run(ids, { kind: "featured", value: true })}><Star /> Feature</DropdownItem>
              <DropdownItem onSelect={() => run(ids, { kind: "featured", value: false })}><StarOff /> Unfeature</DropdownItem>
              <DropdownItem onSelect={() => setPriceOpen(true)}><Percent /> Adjust prices…</DropdownItem>
            </DropdownContent>
          </Dropdown>
          <ConfirmDialog
            trigger={<Button variant="danger-ghost" size="sm"><Trash2 /> Delete</Button>}
            title={`Delete ${selected.size} product${selected.size > 1 ? "s" : ""}?`}
            description="They disappear from your store and product list. Past orders keep their details."
            confirmLabel="Delete"
            onConfirm={async () => { await run(ids, { kind: "delete" }); }}
          />
          <button className="ml-auto text-[13px] text-muted hover:text-ink" onClick={() => setSelected(new Set())}>Clear selection</button>
        </div>
      )}

      <Dialog open={priceOpen} onOpenChange={setPriceOpen}>
        <DialogContent
          size="sm"
          title="Adjust prices"
          description={`Changes the price of every variant of the ${selected.size} selected products. Use a negative number to reduce.`}
          footer={
            <>
              <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
              <Button loading={pending} disabled={!Number(pct)} onClick={() => run(ids, { kind: "price", bps: Math.round(Number(pct) * 100) })}>Apply {Number(pct) > 0 ? "+" : ""}{pct}%</Button>
            </>
          }
        >
          <Field label="Change by (%)" htmlFor="bulk-pct" hint="For example 10 for +10%, or -15 for a 15% reduction.">
            <Input id="bulk-pct" type="number" step="0.5" min={-90} max={500} value={pct} onChange={(e) => setPct(e.target.value)} />
          </Field>
        </DialogContent>
      </Dialog>

      <Table>
        <THead>
          <tr>
            {canManage && (
              <TH className="w-10">
                <Checkbox aria-label="Select all" checked={all ? true : selected.size ? "indeterminate" : false} onCheckedChange={(v) => setSelected(v === true ? new Set(rows.map((r) => r.id)) : new Set())} />
              </TH>
            )}
            <TH>Product</TH>
            <TH>Status</TH>
            <TH className="text-right">Price</TH>
            <TH className="text-right">Stock</TH>
            <TH>Category</TH>
            <TH>Updated</TH>
          </tr>
        </THead>
        <tbody>
          {rows.map((p) => {
            const st = statusOf(PRODUCT_STATUS, p.status);
            return (
              <TR key={p.id} className={selected.has(p.id) ? "bg-brand-soft/30" : undefined}>
                {canManage && (
                  <TD>
                    <Checkbox aria-label={`Select ${p.name}`} checked={selected.has(p.id)} onCheckedChange={() => toggle(p.id)} />
                  </TD>
                )}
                <TD>
                  <Link href={`${base}/products/${p.id}`} className="flex items-center gap-3">
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.image} alt="" className="size-10 shrink-0 rounded-md border border-line object-cover" />
                    ) : (
                      <span className="grid size-10 shrink-0 place-items-center rounded-md border border-line bg-surface-2 text-faint"><ImageOff className="size-4" /></span>
                    )}
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 font-medium text-ink hover:underline">
                        <span className="truncate">{p.name}</span>
                        {p.isFeatured && <Star className="size-3.5 shrink-0 fill-warning text-warning" aria-label="Featured" />}
                      </span>
                      <span className="block text-xs text-muted">
                        {p.variantCount > 1 ? `${p.variantCount} variants` : p.sku ? `SKU ${p.sku}` : "Single variant"}
                      </span>
                    </span>
                  </Link>
                </TD>
                <TD><Badge tone={st.tone}>{st.label}</Badge></TD>
                <TD className="tabular whitespace-nowrap text-right">
                  {formatMoney(p.minPrice, currency)}
                  {p.maxPrice !== p.minPrice && <span className="text-muted"> – {formatMoney(p.maxPrice, currency)}</span>}
                </TD>
                <TD className="tabular text-right">
                  {!p.tracked ? (
                    <span className="text-muted">Not tracked</span>
                  ) : p.stock <= 0 ? (
                    <span className="font-medium text-danger-strong">Out of stock</span>
                  ) : (
                    <span className={p.lowStock ? "font-medium text-warning" : "text-ink"}>{p.stock.toLocaleString()}</span>
                  )}
                </TD>
                <TD className="text-ink-2">{p.category ?? <span className="text-faint">—</span>}</TD>
                <TD className="whitespace-nowrap text-muted">{formatDate(p.updatedAt)}</TD>
              </TR>
            );
          })}
        </tbody>
      </Table>
    </>
  );
}
