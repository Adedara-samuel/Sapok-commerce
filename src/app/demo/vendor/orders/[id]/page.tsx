import { notFound } from "next/navigation";
import { OrderDetailView } from "@/app/vendor/(dashboard)/orders/[id]/view";
import { demoOrderDetail } from "@/server/demo/vendor-views";
import { requireDemo } from "../../../gate";

export const metadata = { title: "Order" };

export default async function DemoOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireDemo(`/demo/vendor/orders/${id}`, "vendor");
  const o = demoOrderDetail(s, id);
  if (!o) notFound();
  return <OrderDetailView base="/demo/vendor" o={o} riders={s.riders.filter((r) => r.isActive).map((r) => ({ id: r.id, name: r.name, phone: r.phone }))} storeUrl="/demo/store" canManage canRefund printable={false} />;
}
