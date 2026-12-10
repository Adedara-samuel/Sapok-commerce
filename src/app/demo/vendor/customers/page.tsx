import { CustomersView, type CustomersSP } from "@/app/vendor/(dashboard)/customers/view";
import { demoCustomerRows } from "@/server/demo/vendor-views";
import { pageParam } from "@/lib/url";
import { requireDemo } from "../../gate";

export const metadata = { title: "Customers" };

export default async function DemoCustomersPage({ searchParams }: { searchParams: Promise<CustomersSP> }) {
  const s = await requireDemo("/demo/vendor/customers", "vendor");
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const { rows, total, pageSize } = demoCustomerRows(s, sp, page);
  return <CustomersView base="/demo/vendor" sp={sp} rows={rows} total={total} page={page} pageSize={pageSize} currency="NGN" />;
}
