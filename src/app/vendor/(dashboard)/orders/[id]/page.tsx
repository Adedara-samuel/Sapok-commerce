import { notFound } from "next/navigation";
import { requireVendor } from "@/server/auth/vendor";
import { getOrderDetail } from "@/server/orders/service";
import { primaryStoreUrl } from "@/server/tenancy/domains";
import { db } from "@/server/db";
import { hasPermission } from "@/lib/permissions";
import { OrderDetailView, type OrderDetailData } from "./view";

export const metadata = { title: "Order" };

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireVendor("orders.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [o, riders, storeUrl] = await Promise.all([
    getOrderDetail(ctx.tenant.id, id),
    db.deliveryRider.findMany({ where: { tenantId: ctx.tenant.id, isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, phone: true } }),
    primaryStoreUrl(ctx.tenant.id),
  ]);
  if (!o) notFound();

  const data: OrderDetailData = {
    ...o,
    shippingAddress: (o.shippingAddress ?? null) as OrderDetailData["shippingAddress"],
    shipment: o.shipment ? { rider: o.shipment.rider ? { name: o.shipment.rider.name, phone: o.shipment.rider.phone } : null, carrier: o.shipment.carrier, trackingRef: o.shipment.trackingRef, dispatchedAt: o.shipment.dispatchedAt, deliveredAt: o.shipment.deliveredAt, receivedBy: o.shipment.receivedBy } : null,
  };

  return (
    <OrderDetailView
      base="/vendor"
      o={data}
      riders={riders}
      storeUrl={storeUrl}
      printable
      canManage={hasPermission(ctx.permissions, "orders.manage") && ctx.access === "full"}
      canRefund={hasPermission(ctx.permissions, "orders.refund") && ctx.access === "full"}
    />
  );
}
