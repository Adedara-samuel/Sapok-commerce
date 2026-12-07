import Link from "next/link";
import { requireDemo } from "../../gate";
import { available } from "@/server/demo/state";
import { formatMoney } from "@/lib/money";
import { PRODUCT_STATUS, statusOf } from "@/lib/status";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";

export const metadata = { title: "Products" };

export default async function DemoProductsPage() {
  const s = await requireDemo("/demo/vendor/products", "vendor");
  return (
    <>
      <PageHeader title="Products" description="Open a product to change its price, stock or visibility, then check the storefront." />
      <Card>
        <Table>
          <THead>
            <tr>
              <TH>Product</TH>
              <TH>Status</TH>
              <TH className="text-right">Price</TH>
              <TH className="text-right">Available</TH>
              <TH>Category</TH>
            </tr>
          </THead>
          <tbody>
            {s.products.map((p) => {
              const st = statusOf(PRODUCT_STATUS, p.status);
              const stock = p.variants.reduce((t, v) => t + available(v), 0);
              const prices = p.variants.map((v) => v.priceMinor);
              return (
                <TR key={p.id}>
                  <TD>
                    <Link href={`/demo/vendor/products/${p.id}`} className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.images[0]} alt="" className="size-10 rounded-md border border-line object-cover" />
                      <span>
                        <span className="block font-medium text-ink hover:underline">{p.name}</span>
                        <span className="text-xs text-muted">{p.variants.length > 1 ? `${p.variants.length} sizes` : "Single item"}</span>
                      </span>
                    </Link>
                  </TD>
                  <TD><Badge tone={st.tone}>{st.label}</Badge></TD>
                  <TD className="tabular text-right">{formatMoney(Math.min(...prices), "NGN")}</TD>
                  <TD className={`tabular text-right ${stock === 0 ? "font-medium text-danger-strong" : stock <= 3 ? "font-medium text-warning" : ""}`}>{stock === 0 ? "Out of stock" : stock}</TD>
                  <TD className="text-ink-2">{s.categories.find((c) => c.id === p.categoryId)?.name}</TD>
                </TR>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
