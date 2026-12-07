import Link from "next/link";
import { Users } from "lucide-react";
import { requireVendor } from "@/server/auth/vendor";
import { listCustomers } from "@/server/customers/service";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { pageParam, withParams } from "@/lib/url";
import { Avatar, Badge, Card, EmptyState, PageHeader, Pagination } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { FilterBar, SearchFilter, SelectFilter } from "@/components/app/filters";

export const metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string; page?: string }> }) {
  const ctx = await requireVendor("customers.view");
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const { rows, total, pageSize } = await listCustomers(ctx.tenant.id, { search: sp.q, sort: sp.sort, page });
  const cur = ctx.tenant.currency;

  return (
    <>
      <PageHeader title="Customers" description="Shoppers who created an account at your store." />
      <Card>
        <FilterBar>
          <SearchFilter placeholder="Name, email or phone" />
          <SelectFilter
            param="sort"
            label="Sort"
            options={[
              { value: "all", label: "Newest customers" },
              { value: "recent-order", label: "Most recent order" },
            ]}
          />
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState icon={Users} title={sp.q ? "No customers match" : "No customers yet"} description="Customers appear here when they create an account or check out at your store." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>Customer</TH>
                  <TH>Phone</TH>
                  <TH className="text-right">Orders</TH>
                  <TH className="text-right">Total spent</TH>
                  <TH>Last order</TH>
                  <TH>Joined</TH>
                </tr>
              </THead>
              <tbody>
                {rows.map((c) => (
                  <TR key={c.id}>
                    <TD>
                      <Link href={`/vendor/customers/${c.id}`} className="flex items-center gap-3">
                        <Avatar name={c.name} size={32} />
                        <span className="min-w-0">
                          <span className="flex items-center gap-2 font-medium text-ink hover:underline">
                            {c.name}
                            {c.isBlocked && <Badge tone="danger">Blocked</Badge>}
                          </span>
                          <span className="block truncate text-xs text-muted">{c.email}</span>
                        </span>
                      </Link>
                    </TD>
                    <TD className="text-ink-2">{c.phone ?? "—"}</TD>
                    <TD className="tabular text-right">{c.orders}</TD>
                    <TD className="tabular text-right font-medium">{formatMoney(c.spentMinor, cur)}</TD>
                    <TD className="whitespace-nowrap text-muted">{c.lastOrderAt ? formatDate(c.lastOrderAt) : "—"}</TD>
                    <TD className="whitespace-nowrap text-muted">{formatDate(c.joinedAt)}</TD>
                  </TR>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => withParams("/vendor/customers", sp, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}
