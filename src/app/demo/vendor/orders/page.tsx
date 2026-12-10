import { OrdersView, type OrdersSP } from "@/app/vendor/(dashboard)/orders/view";
import { demoOrderRows } from "@/server/demo/vendor-views";
import { pageParam } from "@/lib/url";
import { requireDemo } from "../../gate";

export const metadata = { title: "Orders" };

export default async function DemoOrdersPage({ searchParams }: { searchParams: Promise<OrdersSP> }) {
  const s = await requireDemo("/demo/vendor/orders", "vendor");
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const { rows, total, pageSize } = demoOrderRows(s, sp, page);
  return <OrdersView base="/demo/vendor" sp={sp} rows={rows} total={total} page={page} pageSize={pageSize} exportHref={null} />;
}
