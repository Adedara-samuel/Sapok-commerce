import { notFound } from "next/navigation";
import { requireVendor } from "@/server/auth/vendor";
import { getOrderDetail } from "@/server/orders/service";
import { db } from "@/server/db";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { PrintButton } from "./print-button";

export const metadata = { title: "Print", robots: { index: false } };

type Address = { recipient?: string; phone?: string; line1?: string; line2?: string; area?: string; city?: string; state?: string; landmark?: string };

export default async function PrintOrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ doc?: string }> }) {
  const ctx = await requireVendor("orders.view");
  const { id } = await params;
  const { doc } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [o, store] = await Promise.all([getOrderDetail(ctx.tenant.id, id), db.store.findUnique({ where: { tenantId: ctx.tenant.id } })]);
  if (!o) notFound();
  const invoice = doc === "invoice";
  const paid = o.paymentStatus === "PAID" || o.paymentStatus === "PARTIALLY_REFUNDED" || o.paymentStatus === "REFUNDED";
  if (invoice && !paid) notFound();
  const a = (o.shippingAddress ?? null) as Address | null;
  const cur = o.currency;

  return (
    <div className="min-h-dvh bg-white text-[#111] print:min-h-0">
      <div className="mx-auto max-w-3xl px-8 py-10 print:px-0 print:py-0">
        <div className="mb-8 flex items-center justify-between print:hidden">
          <span className="text-sm text-[#666]">{invoice ? "Invoice" : "Packing slip"} preview</span>
          <PrintButton />
        </div>
        <header className="flex items-start justify-between gap-6 border-b border-[#ddd] pb-6">
          <div>
            {store?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={store.logoUrl} alt="" className="mb-2 h-10 w-auto" />
            ) : null}
            <div className="text-lg font-bold">{store?.name ?? ctx.tenant.businessName}</div>
            <div className="text-sm text-[#555]">
              {[store?.address, store?.city, store?.state].filter(Boolean).join(", ")}
              {store?.contactPhone && <><br />{store.contactPhone}</>}
              {store?.contactEmail && <><br />{store.contactEmail}</>}
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold uppercase tracking-wide">{invoice ? "Invoice" : "Packing slip"}</div>
            <div className="mt-1 text-sm text-[#555]">
              {invoice && o.invoice ? <>No. {o.invoice.invoiceNumber}<br /></> : null}
              Order {o.orderNumber}
              <br />
              {formatDate(invoice && o.paidAt ? o.paidAt : o.placedAt)}
            </div>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-6 py-6 text-sm">
          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#777]">{invoice ? "Billed to" : "Customer"}</div>
            <div className="font-medium">{o.customer.name}</div>
            <div className="text-[#555]">{o.customer.email}</div>
            {o.customer.phone && <div className="text-[#555]">{o.customer.phone}</div>}
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#777]">{o.fulfilment === "PICKUP" ? "Pickup" : "Ship to"}</div>
            {a ? (
              <div className="text-[#333]">
                {a.recipient}
                <br />
                {a.line1}
                {a.line2 ? `, ${a.line2}` : ""}
                <br />
                {[a.area, a.city, a.state].filter(Boolean).join(", ")}
                {a.landmark && <><br />Landmark: {a.landmark}</>}
                {a.phone && <><br />{a.phone}</>}
              </div>
            ) : (
              <div className="text-[#555]">Customer collects in store</div>
            )}
          </div>
        </section>

        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-y border-[#ddd] text-left text-xs uppercase tracking-wider text-[#777]">
              <th className="py-2 font-semibold">Item</th>
              <th className="py-2 font-semibold">SKU</th>
              <th className="py-2 text-right font-semibold">Qty</th>
              {invoice && <th className="py-2 text-right font-semibold">Unit</th>}
              {invoice && <th className="py-2 text-right font-semibold">Total</th>}
              {!invoice && <th className="w-16 py-2 text-right font-semibold">Packed</th>}
            </tr>
          </thead>
          <tbody>
            {o.items.map((it) => (
              <tr key={it.id} className="border-b border-[#eee]">
                <td className="py-2.5">
                  {it.productName}
                  {it.variantTitle && it.variantTitle !== "Default" && <span className="text-[#666]"> · {it.variantTitle}</span>}
                </td>
                <td className="py-2.5 font-mono text-xs text-[#555]">{it.sku ?? "—"}</td>
                <td className="py-2.5 text-right">{it.quantity}</td>
                {invoice && <td className="py-2.5 text-right">{formatMoney(it.unitPriceMinor, cur)}</td>}
                {invoice && <td className="py-2.5 text-right">{formatMoney(it.lineTotalMinor, cur)}</td>}
                {!invoice && (
                  <td className="py-2.5 text-right">
                    <span className="inline-block size-4 border border-[#999]" />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>

        {invoice && (
          <dl className="ml-auto mt-4 w-64 text-sm">
            {[
              ["Subtotal", o.subtotalMinor],
              ...(o.discountMinor ? [["Discount", -o.discountMinor] as [string, number]] : []),
              [o.fulfilment === "PICKUP" ? "Pickup" : "Delivery", o.shippingMinor],
              ...(o.taxMinor ? [["Tax", o.taxMinor] as [string, number]] : []),
            ].map(([k, v]) => (
              <div key={k as string} className="flex justify-between py-0.5 text-[#444]">
                <dt>{k}</dt>
                <dd>{(v as number) < 0 ? `−${formatMoney(-(v as number), cur)}` : formatMoney(v as number, cur)}</dd>
              </div>
            ))}
            <div className="mt-1 flex justify-between border-t border-[#ccc] pt-1.5 text-base font-bold">
              <dt>Total paid</dt>
              <dd>{formatMoney(o.totalMinor, cur)}</dd>
            </div>
          </dl>
        )}

        {o.customerNote && (
          <div className="mt-6 rounded border border-[#ddd] p-3 text-sm">
            <span className="font-semibold">Customer note: </span>
            {o.customerNote}
          </div>
        )}
        <footer className="mt-10 border-t border-[#ddd] pt-4 text-center text-xs text-[#777]">Thank you for shopping with {store?.name ?? ctx.tenant.businessName}.</footer>
      </div>
    </div>
  );
}
