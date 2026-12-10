import { requireVendor } from "@/server/auth/vendor";
import { listCustomers } from "@/server/customers/service";
import { pageParam } from "@/lib/url";
import { CustomersView, type CustomersSP } from "./view";

export const metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<CustomersSP> }) {
  const ctx = await requireVendor("customers.view");
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const { rows, total, pageSize } = await listCustomers(ctx.tenant.id, { search: sp.q, sort: sp.sort, page });
  return <CustomersView base="/vendor" sp={sp} rows={rows} total={total} page={page} pageSize={pageSize} currency={ctx.tenant.currency} />;
}
