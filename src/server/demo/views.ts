import "server-only";
import type { OrderDetail, OrderSummary } from "@/lib/storefront/types";
import type { DemoOrder } from "./fixtures";
import type { DemoState } from "./state";

export function demoOrderSummary(o: DemoOrder): OrderSummary {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    paymentStatus: o.paid ? "PAID" : o.status === "CANCELLED" ? "UNPAID" : "PENDING",
    totalMinor: o.totalMinor,
    currency: "NGN",
    itemCount: o.items.reduce((t, i) => t + i.quantity, 0),
    placedAt: o.placedAt,
    trackingToken: o.trackingToken,
    firstImage: o.items[0]?.image ?? null,
  };
}

export function demoOrderDetail(s: DemoState, o: DemoOrder): OrderDetail {
  const customer = s.customers.find((c) => c.id === o.customerId);
  return {
    ...demoOrderSummary(o),
    items: o.items.map((i) => ({ name: i.name, variantTitle: i.variantTitle, quantity: i.quantity, unitPriceMinor: i.unitPriceMinor, lineTotalMinor: i.unitPriceMinor * i.quantity, image: i.image })),
    subtotalMinor: o.subtotalMinor,
    discountMinor: o.discountMinor,
    shippingMinor: o.shippingMinor,
    taxMinor: o.taxMinor,
    fulfilment: o.fulfilment,
    shippingAddress: o.address ? { recipient: o.address.recipient, phone: o.address.phone, line1: o.address.line1, area: o.address.area, city: o.address.city, state: o.address.state } : null,
    timeline: o.history.filter((h, i, arr) => i === 0 || h.status !== arr[i - 1].status).map((h) => ({ status: h.status, at: h.at, note: h.note })),
    shipment: o.riderName ? { carrier: "In-house rider", trackingRef: null, riderName: o.riderName, riderPhone: o.riderPhone ?? "+234 800 000 0001", notes: null, dispatchedAt: o.history.find((h) => h.status === "DISPATCHED")?.at ?? null, deliveredAt: o.history.find((h) => h.status === "DELIVERED")?.at ?? null } : null,
    customerName: customer?.name ?? "Customer",
  };
}
