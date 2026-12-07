import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { requireDemo } from "../../../gate";
import { formatMoney } from "@/lib/money";
import { allowedTransitions, ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "@/lib/order-status";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, CardBody, CardHeader, Notice, PageHeader } from "@/components/ui/primitives";
import { DemoTransitions } from "./controls";

export const metadata = { title: "Order" };

export default async function DemoOrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireDemo(`/demo/vendor/orders/${id}`, "vendor");
  const o = s.orders.find((x) => x.id === id);
  if (!o) notFound();
  const c = s.customers.find((x) => x.id === o.customerId);
  const allowed = allowedTransitions(o.status, o.fulfilment);
  return (
    <>
      <PageHeader
        back={{ href: "/demo/vendor/orders", label: "Orders" }}
        title={`Order ${o.orderNumber}`}
        meta={
          <>
            <Badge tone={ORDER_STATUS_TONE[o.status]} dot>{ORDER_STATUS_LABEL[o.status]}</Badge>
            {o.paid ? <Badge tone="success">Paid</Badge> : <Badge tone="warning">Unpaid</Badge>}
          </>
        }
        description={`Placed ${formatDateTime(o.placedAt)}`}
      />
      {o.status === "PENDING_PAYMENT" && (
        <Notice tone="warning" className="mb-6" title="Waiting for payment">
          Orders confirm only when payment is verified. Stock is held meanwhile. You can cancel it, or open the storefront as the shopper to pay (simulated).
        </Notice>
      )}
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          {allowed.length > 0 && (
            <Card>
              <CardHeader title="Next step" />
              <CardBody>
                <DemoTransitions orderId={o.id} allowed={allowed} />
              </CardBody>
            </Card>
          )}
          <Card>
            <CardHeader title="Items" />
            <ul className="divide-y divide-line">
              {o.items.map((it, i) => (
                <li key={i} className="flex items-center gap-4 px-5 py-3">
                  {it.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={it.image} alt="" className="size-12 rounded-md border border-line object-cover" />
                  )}
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="font-medium text-ink">{it.name}</div>
                    <div className="text-xs text-muted">
                      {it.variantTitle ? `${it.variantTitle} · ` : ""}
                      {formatMoney(it.unitPriceMinor, "NGN")} × {it.quantity}
                    </div>
                  </div>
                  <span className="tabular text-sm font-medium">{formatMoney(it.unitPriceMinor * it.quantity, "NGN")}</span>
                </li>
              ))}
            </ul>
            <dl className="border-t border-line px-5 py-4 text-sm">
              <div className="flex justify-between text-ink-2"><dt>Subtotal</dt><dd className="tabular">{formatMoney(o.subtotalMinor, "NGN")}</dd></div>
              {o.discountMinor > 0 && <div className="flex justify-between text-ink-2"><dt>Discount</dt><dd className="tabular">−{formatMoney(o.discountMinor, "NGN")}</dd></div>}
              <div className="flex justify-between text-ink-2"><dt>Delivery</dt><dd className="tabular">{formatMoney(o.shippingMinor, "NGN")}</dd></div>
              <div className="mt-1 flex justify-between border-t border-line pt-2 font-semibold text-ink"><dt>Total</dt><dd className="tabular">{formatMoney(o.totalMinor, "NGN")}</dd></div>
            </dl>
          </Card>
          <Card>
            <CardHeader title="Timeline" />
            <ol className="px-5 py-4">
              {o.history.map((h, i) => (
                <li key={i} className="relative border-l border-line pb-4 pl-5 last:pb-0">
                  <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full bg-brand" aria-hidden />
                  <div className="text-sm font-medium text-ink">{ORDER_STATUS_LABEL[h.status]}</div>
                  {h.note && <div className="text-sm text-ink-2">{h.note}</div>}
                  <div className="text-xs text-muted">{formatDateTime(h.at)} · {h.actor}</div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Customer" />
            <CardBody className="text-sm">
              <div className="font-medium text-ink">{c?.name}</div>
              <div className="text-muted">{c?.email}</div>
              <div className="text-muted">{c?.phone}</div>
            </CardBody>
          </Card>
          {o.address && (
            <Card>
              <CardHeader title="Delivery address" />
              <CardBody className="flex gap-2 text-sm text-ink-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted" />
                <span>
                  {o.address.recipient}
                  <br />
                  {o.address.line1}
                  <br />
                  {o.address.city}, {o.address.state}
                </span>
              </CardBody>
            </Card>
          )}
          <Card>
            <CardBody className="text-sm">
              <Link href={`/demo/store/track/${o.trackingToken}`} target="_blank" className="font-medium text-brand hover:underline">Open the customer&apos;s tracking page</Link>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
