import { Check, Package } from "lucide-react";
import type { OrderDetail } from "@/lib/storefront/types";
import { ORDER_STATUS_LABEL, trackingSteps } from "@/lib/order-status";
import { formatMoney } from "@/lib/money";
import { formatDate, formatDateTime } from "@/lib/utils";

const TERMINAL_BAD = ["CANCELLED", "REJECTED", "RETURNED"];

export function OrderTimeline({ order }: { order: OrderDetail }) {
  if (order.status === "PENDING_PAYMENT") return <p className="sf-muted text-sm">Waiting for payment confirmation.</p>;
  if (TERMINAL_BAD.includes(order.status)) {
    const ev = [...order.timeline].reverse().find((t) => t.status === order.status);
    return (
      <div className="border p-4 text-sm sf-border sf-radius">
        <div className="font-semibold">{ORDER_STATUS_LABEL[order.status]}</div>
        {ev?.note && <p className="sf-muted mt-1">{ev.note}</p>}
        {ev && <p className="sf-muted mt-1 text-xs">{formatDateTime(ev.at)}</p>}
      </div>
    );
  }
  const steps = trackingSteps(order.fulfilment);
  const reachedIdx = Math.max(...order.timeline.map((t) => steps.indexOf(t.status)), steps.indexOf(order.status));
  return (
    <ol className="flex flex-col">
      {steps.map((s, i) => {
        const ev = order.timeline.find((t) => t.status === s);
        const done = i <= reachedIdx;
        return (
          <li key={s} className="relative flex gap-4 pb-6 last:pb-0">
            {i < steps.length - 1 && <span className="absolute left-[11px] top-6 h-[calc(100%-12px)] w-0.5" style={{ background: i < reachedIdx ? "var(--s-primary)" : "var(--s-border)" }} aria-hidden />}
            <span className="relative z-10 grid size-6 shrink-0 place-items-center rounded-full border-2" style={done ? { background: "var(--s-primary)", borderColor: "var(--s-primary)", color: "var(--s-primary-text)" } : { borderColor: "var(--s-border)", background: "var(--s-bg)" }}>
              {done && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <div className="-mt-0.5">
              <div className={done ? "font-semibold" : "sf-muted"}>{ORDER_STATUS_LABEL[s]}</div>
              {ev && <div className="sf-muted text-xs">{formatDateTime(ev.at)}</div>}
              {ev?.note && <div className="sf-muted text-sm">{ev.note}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function OrderView({ order, showAddress = true }: { order: OrderDetail; showAddress?: boolean }) {
  const cur = order.currency;
  const a = order.shippingAddress;
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div className="flex flex-col gap-8">
        <section>
          <h2 className="sf-h mb-4 text-xl">Progress</h2>
          <OrderTimeline order={order} />
          {order.shipment && (order.shipment.riderName || order.shipment.carrier || order.shipment.trackingRef) && (
            <div className="mt-5 border p-4 text-sm sf-border sf-radius sf-surface">
              {order.shipment.riderName && (
                <div>
                  Your rider: <strong>{order.shipment.riderName}</strong>
                  {order.shipment.riderPhone && (
                    <>
                      {" "}· <a href={`tel:${order.shipment.riderPhone}`} className="underline">{order.shipment.riderPhone}</a>
                    </>
                  )}
                </div>
              )}
              {order.shipment.carrier && !order.shipment.riderName && <div>Courier: {order.shipment.carrier}</div>}
              {order.shipment.trackingRef && <div>Tracking reference: {order.shipment.trackingRef}</div>}
              {order.shipment.deliveredAt && <div className="sf-muted mt-1">Delivered {formatDate(order.shipment.deliveredAt)}</div>}
            </div>
          )}
        </section>
        <section>
          <h2 className="sf-h mb-4 text-xl">Items</h2>
          <ul className="divide-y sf-border" style={{ borderColor: "var(--s-border)" }}>
            {order.items.map((it, i) => (
              <li key={i} className="flex items-center gap-4 py-3">
                <span className="grid size-16 shrink-0 place-items-center overflow-hidden sf-radius sf-surface">
                  {it.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={it.image} alt="" className="size-full object-cover" />
                  ) : (
                    <Package className="sf-muted size-5" />
                  )}
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium">{it.name}</span>
                  <span className="sf-muted">
                    {it.variantTitle ? `${it.variantTitle} · ` : ""}Qty {it.quantity}
                  </span>
                </span>
                <span className="tabular text-sm font-medium">{formatMoney(it.lineTotalMinor, cur)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <aside className="flex h-fit flex-col gap-5">
        <div className="border p-5 text-sm sf-border sf-radius sf-surface">
          <dl className="flex flex-col gap-2">
            <div className="flex justify-between"><dt className="sf-muted">Subtotal</dt><dd className="tabular">{formatMoney(order.subtotalMinor, cur)}</dd></div>
            {order.discountMinor > 0 && <div className="flex justify-between"><dt className="sf-muted">Discount</dt><dd className="tabular">−{formatMoney(order.discountMinor, cur)}</dd></div>}
            <div className="flex justify-between"><dt className="sf-muted">{order.fulfilment === "PICKUP" ? "Pickup" : "Delivery"}</dt><dd className="tabular">{order.shippingMinor ? formatMoney(order.shippingMinor, cur) : "Free"}</dd></div>
            {order.taxMinor > 0 && <div className="flex justify-between"><dt className="sf-muted">Tax</dt><dd className="tabular">{formatMoney(order.taxMinor, cur)}</dd></div>}
            <div className="mt-1 flex justify-between border-t pt-2 text-base font-semibold sf-border"><dt>Total</dt><dd className="tabular">{formatMoney(order.totalMinor, cur)}</dd></div>
          </dl>
        </div>
        {showAddress && a && (a.line1 || a.city) && (
          <div className="border p-5 text-sm sf-border sf-radius">
            <div className="mb-1 font-semibold">{order.fulfilment === "PICKUP" ? "Pickup" : "Delivering to"}</div>
            <div className="sf-muted">
              {a.recipient && <>{a.recipient}<br /></>}
              {a.line1 && <>{a.line1}<br /></>}
              {[a.area, a.city, a.state].filter(Boolean).join(", ")}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
