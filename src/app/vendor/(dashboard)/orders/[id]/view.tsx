import Link from "next/link";
import { ExternalLink, FileText, MapPin, Package, Printer, User } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { allowedTransitions, ORDER_STATUS_LABEL, ORDER_STATUS_TONE, type OrderStatusKey } from "@/lib/order-status";
import { PAYMENT_STATUS, TXN_STATUS, statusOf } from "@/lib/status";
import { formatDateTime, titleCase } from "@/lib/utils";
import { Badge, Card, CardBody, CardHeader, Notice, PageHeader } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { RefundDialog, TransitionButtons } from "./controls";

type Address = { recipient?: string; phone?: string; line1?: string; line2?: string; area?: string; city?: string; state?: string; landmark?: string; instructions?: string };

export type OrderDetailData = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  fulfilment: "DELIVERY" | "PICKUP";
  placedAt: Date | string;
  reservationExpiresAt: Date | string | null;
  currency: string;
  items: { id: string; productId: string; productName: string; variantTitle: string | null; sku: string | null; imageUrl: string | null; unitPriceMinor: number; quantity: number; lineTotalMinor: number }[];
  subtotalMinor: number;
  discountMinor: number;
  couponCode: string | null;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  payments: { id: string; provider: string; channel: string | null; reference: string; failureReason: string | null; status: string; amountMinor: number; currency: string }[];
  refunds: { id: string; status: string; reason: string | null; createdAt: Date | string; amountMinor: number }[];
  history: { id: string; fromStatus: string | null; toStatus: string; note: string | null; createdAt: Date | string; actorName: string | null; actorType: string }[];
  customer: { id: string; name: string; email: string; phone: string | null };
  customerNote: string | null;
  shippingAddress: Address | null;
  shipment: { rider: { name: string; phone: string } | null; carrier: string | null; trackingRef: string | null; dispatchedAt: Date | string | null; deliveredAt: Date | string | null; receivedBy: string | null } | null;
  trackingToken: string;
};

export function OrderDetailView({ base, o, riders, storeUrl, canManage, canRefund, printable }: { base: string; o: OrderDetailData; riders: { id: string; name: string; phone: string }[]; storeUrl: string | null; canManage: boolean; canRefund: boolean; printable: boolean }) {
  const status = o.status as OrderStatusKey;
  const allowed = allowedTransitions(status, o.fulfilment);
  const ps = statusOf(PAYMENT_STATUS, o.paymentStatus);
  const refunded = o.refunds.filter((r) => r.status !== "FAILED").reduce((s, r) => s + r.amountMinor, 0);
  const refundable = o.totalMinor - refunded;
  const addr = o.shippingAddress;
  const cur = o.currency;
  const paid = o.paymentStatus === "PAID" || o.paymentStatus === "PARTIALLY_REFUNDED";

  return (
    <>
      <PageHeader
        back={{ href: `${base}/orders`, label: "Orders" }}
        title={`Order ${o.orderNumber}`}
        meta={
          <>
            <Badge tone={ORDER_STATUS_TONE[status]} dot>
              {ORDER_STATUS_LABEL[status]}
            </Badge>
            <Badge tone={ps.tone}>{ps.label}</Badge>
          </>
        }
        description={`Placed ${formatDateTime(o.placedAt)} · ${o.fulfilment === "PICKUP" ? "Store pickup" : "Delivery"}`}
        actions={
          printable ? (
            <>
              <Button variant="secondary" asChild>
                <a href={`${base}/orders/${o.id}/print?doc=packing`} target="_blank" rel="noreferrer">
                  <Printer /> Packing slip
                </a>
              </Button>
              {paid && (
                <Button variant="secondary" asChild>
                  <a href={`${base}/orders/${o.id}/print?doc=invoice`} target="_blank" rel="noreferrer">
                    <FileText /> Invoice
                  </a>
                </Button>
              )}
            </>
          ) : undefined
        }
      />

      {status === "PENDING_PAYMENT" && (
        <Notice tone="warning" title="Waiting for payment" className="mb-6">
          The customer hasn&apos;t completed payment. Stock is held until {o.reservationExpiresAt ? formatDateTime(o.reservationExpiresAt) : "the reservation expires"}; unpaid orders are cancelled automatically. Orders are confirmed only after Paystack verifies the payment.
        </Notice>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          {canManage && allowed.length > 0 && (
            <Card>
              <CardHeader title="Next step" description="Move the order forward. The customer is kept informed automatically." />
              <CardBody>
                <TransitionButtons orderId={o.id} allowed={allowed} riders={riders} paid={paid} orderNumber={o.orderNumber} />
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Items" description={`${o.items.reduce((s, i) => s + i.quantity, 0)} item(s)`} />
            <ul className="divide-y divide-line">
              {o.items.map((it) => (
                <li key={it.id} className="flex items-center gap-4 px-5 py-3">
                  {it.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={it.imageUrl} alt="" className="size-12 shrink-0 rounded-md border border-line object-cover" />
                  ) : (
                    <span className="grid size-12 shrink-0 place-items-center rounded-md border border-line bg-surface-2 text-faint">
                      <Package className="size-4" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <Link href={`${base}/products/${it.productId}`} className="font-medium text-ink hover:underline">
                      {it.productName}
                    </Link>
                    <div className="text-xs text-muted">
                      {it.variantTitle && it.variantTitle !== "Default" ? `${it.variantTitle} · ` : ""}
                      {it.sku ? `SKU ${it.sku} · ` : ""}
                      {formatMoney(it.unitPriceMinor, cur)} × {it.quantity}
                    </div>
                  </div>
                  <div className="tabular text-right text-sm font-medium text-ink">{formatMoney(it.lineTotalMinor, cur)}</div>
                </li>
              ))}
            </ul>
            <dl className="border-t border-line px-5 py-4 text-sm">
              {[
                ["Subtotal", o.subtotalMinor],
                ...(o.discountMinor ? [[`Discount${o.couponCode ? ` (${o.couponCode})` : ""}`, -o.discountMinor] as [string, number]] : []),
                [o.fulfilment === "PICKUP" ? "Pickup" : "Delivery", o.shippingMinor],
                ...(o.taxMinor ? [["Tax", o.taxMinor] as [string, number]] : []),
              ].map(([k, v]) => (
                <div key={k as string} className="flex justify-between py-1 text-ink-2">
                  <dt>{k}</dt>
                  <dd className="tabular">{(v as number) < 0 ? `−${formatMoney(-(v as number), cur)}` : formatMoney(v as number, cur)}</dd>
                </div>
              ))}
              <div className="mt-1 flex justify-between border-t border-line pt-2 text-base font-semibold text-ink">
                <dt>Total</dt>
                <dd className="tabular">{formatMoney(o.totalMinor, cur)}</dd>
              </div>
              {refunded > 0 && (
                <div className="flex justify-between pt-1 text-danger-strong">
                  <dt>Refunded</dt>
                  <dd className="tabular">−{formatMoney(refunded, cur)}</dd>
                </div>
              )}
            </dl>
          </Card>

          <Card>
            <CardHeader title="Payments & refunds" actions={canRefund && paid && refundable > 0 ? <RefundDialog orderId={o.id} refundableMinor={refundable} currency={cur} hasOnlinePayment={o.payments.some((p) => p.status === "SUCCESS")} /> : undefined} />
            {o.payments.length === 0 && o.refunds.length === 0 ? (
              <CardBody className="text-sm text-muted">No payment attempts yet.</CardBody>
            ) : (
              <ul className="divide-y divide-line">
                {o.payments.map((p) => {
                  const s = statusOf(TXN_STATUS, p.status);
                  return (
                    <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                      <div>
                        <div className="text-ink">
                          {titleCase(p.provider)} {p.channel ? `· ${p.channel}` : ""}
                        </div>
                        <div className="font-mono text-xs text-muted">{p.reference}</div>
                        {p.failureReason && <div className="text-xs text-danger-strong">{p.failureReason}</div>}
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge tone={s.tone}>{s.label}</Badge>
                        <span className="tabular w-24 text-right">{formatMoney(p.amountMinor, p.currency)}</span>
                      </div>
                    </li>
                  );
                })}
                {o.refunds.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div>
                      <div className="text-ink">Refund · {titleCase(r.status)}</div>
                      <div className="text-xs text-muted">
                        {r.reason} · {formatDateTime(r.createdAt)}
                      </div>
                    </div>
                    <span className="tabular w-24 text-right text-danger-strong">−{formatMoney(r.amountMinor, cur)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Timeline" />
            <ol className="px-5 py-4">
              {o.history.map((h) => (
                <li key={h.id} className="relative border-l border-line pb-4 pl-5 last:pb-0">
                  <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full border-2 border-surface bg-brand" aria-hidden />
                  <div className="text-sm font-medium text-ink">{h.fromStatus === h.toStatus ? "Update" : ORDER_STATUS_LABEL[h.toStatus as OrderStatusKey]}</div>
                  {h.note && <div className="text-sm text-ink-2">{h.note}</div>}
                  <div className="text-xs text-muted">
                    {formatDateTime(h.createdAt)} · {h.actorName ?? titleCase(h.actorType)}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Customer" />
            <CardBody className="flex flex-col gap-1 text-sm">
              <Link href={`${base}/customers/${o.customer.id}`} className="flex items-center gap-2 font-medium text-ink hover:underline">
                <User className="size-4 text-muted" /> {o.customer.name}
              </Link>
              <a href={`mailto:${o.customer.email}`} className="text-brand hover:underline">
                {o.customer.email}
              </a>
              {o.customer.phone && <a href={`tel:${o.customer.phone}`} className="text-ink-2">{o.customer.phone}</a>}
              {o.customerNote && (
                <div className="mt-3 rounded-lg bg-surface-2 p-3 text-ink-2">
                  <div className="eyebrow mb-1">Customer note</div>
                  {o.customerNote}
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={o.fulfilment === "PICKUP" ? "Pickup" : "Delivery address"} />
            <CardBody className="text-sm text-ink-2">
              {addr ? (
                <address className="flex gap-2 not-italic">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-muted" />
                  <span>
                    <span className="font-medium text-ink">{addr.recipient}</span>
                    <br />
                    {addr.line1}
                    {addr.line2 ? `, ${addr.line2}` : ""}
                    <br />
                    {[addr.area, addr.city, addr.state].filter(Boolean).join(", ")}
                    {addr.landmark && <><br />Landmark: {addr.landmark}</>}
                    {addr.phone && <><br />{addr.phone}</>}
                    {addr.instructions && <><br /><span className="text-muted">{addr.instructions}</span></>}
                  </span>
                </address>
              ) : (
                <span className="text-muted">The customer collects from your store.</span>
              )}
            </CardBody>
          </Card>

          {o.shipment && (
            <Card>
              <CardHeader title="Shipment" />
              <CardBody className="flex flex-col gap-1 text-sm text-ink-2">
                {o.shipment.rider && (
                  <div>
                    Rider: <span className="text-ink">{o.shipment.rider.name}</span> · {o.shipment.rider.phone}
                  </div>
                )}
                {o.shipment.carrier && <div>Carrier: {o.shipment.carrier}</div>}
                {o.shipment.trackingRef && <div>Tracking: <span className="font-mono">{o.shipment.trackingRef}</span></div>}
                {o.shipment.dispatchedAt && <div>Dispatched {formatDateTime(o.shipment.dispatchedAt)}</div>}
                {o.shipment.deliveredAt && <div>Delivered {formatDateTime(o.shipment.deliveredAt)}{o.shipment.receivedBy ? ` to ${o.shipment.receivedBy}` : ""}</div>}
              </CardBody>
            </Card>
          )}

          {storeUrl && (
            <Card>
              <CardBody className="text-sm">
                <div className="mb-1 font-medium text-ink">Customer tracking link</div>
                <a href={`${storeUrl}/track/${o.trackingToken}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 break-all text-brand hover:underline">
                  Open tracking page <ExternalLink className="size-3.5 shrink-0" />
                </a>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
