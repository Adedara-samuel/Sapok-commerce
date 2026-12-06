import Link from "next/link";
import { Receipt } from "lucide-react";
import { requirePlatformUser } from "@/server/auth/platform";
import { listSubscriptionTransactions } from "@/server/platform/queries";
import { integrations } from "@/server/env";
import { INTERVAL_LABEL } from "@/lib/licensing";
import { formatMoney } from "@/lib/money";
import { parseRange } from "@/lib/range";
import { TXN_STATUS, statusOf } from "@/lib/status";
import { formatDateTime, titleCase } from "@/lib/utils";
import { pageParam, withParams } from "@/lib/url";
import { Badge, Card, EmptyState, Notice, PageHeader, Pagination, StatCard } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { DateRangeFilter, FilterBar, SearchFilter, SelectFilter } from "@/components/app/filters";

export const metadata = { title: "Subscription payments" };

type SP = { q?: string; status?: string; from?: string; to?: string; page?: string };

export default async function BillingPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePlatformUser(["SUPER_ADMIN", "FINANCE", "PLATFORM_ADMIN"]);
  const sp = await searchParams;
  const range = parseRange(sp, 90);
  const page = pageParam(sp.page);
  const { rows, total, pageSize, sums } = await listSubscriptionTransactions({ status: sp.status, search: sp.q, from: range.from, to: range.to, page });
  const sum = (s: string) => sums.find((x) => x.status === s);

  return (
    <>
      <PageHeader title="Subscription payments" description="Payments from vendors to SAPOK TECH for their plans. Confirmed only by server-side verification with Paystack." actions={<DateRangeFilter defaultFrom={range.fromYmd} defaultTo={range.toYmd} />} />
      {!integrations().paystackPlatform && (
        <Notice tone="warning" title="Paystack is not configured" className="mb-6">
          Set PAYSTACK_SECRET_KEY on the server to accept subscription payments. Vendors see a clear message instead of a checkout until then.
        </Notice>
      )}
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Collected" value={formatMoney(sum("SUCCESS")?._sum.amountMinor ?? 0, "NGN")} hint={`${sum("SUCCESS")?._count._all ?? 0} payments`} />
        <StatCard label="Pending" value={(sum("PENDING")?._count._all ?? 0).toLocaleString()} hint="Awaiting verification" />
        <StatCard label="Failed" value={(sum("FAILED")?._count._all ?? 0).toLocaleString()} />
        <StatCard label="Abandoned" value={(sum("ABANDONED")?._count._all ?? 0).toLocaleString()} />
      </section>
      <Card>
        <FilterBar>
          <SearchFilter placeholder="Reference, receipt or store" />
          <SelectFilter param="status" label="Status" options={[{ value: "all", label: "All statuses" }, ...Object.entries(TXN_STATUS).map(([value, s]) => ({ value, label: s.label }))]} />
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState icon={Receipt} title="No payments in this period" description="Try a wider date range or a different status." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>Store</TH>
                  <TH>Plan</TH>
                  <TH>Reference</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Amount</TH>
                  <TH>Date</TH>
                </tr>
              </THead>
              <tbody>
                {rows.map((x) => {
                  const s = statusOf(TXN_STATUS, x.status);
                  return (
                    <TR key={x.id}>
                      <TD>
                        <Link href={`/admin/vendors/${x.tenant.id}`} className="font-medium text-ink hover:underline">
                          {x.tenant.businessName}
                        </Link>
                        <div className="text-xs text-muted">{titleCase(x.kind)}</div>
                      </TD>
                      <TD>
                        {x.subscription.plan.name}
                        <div className="text-xs text-muted">{INTERVAL_LABEL[x.subscription.interval]}</div>
                      </TD>
                      <TD>
                        <span className="font-mono text-xs">{x.reference}</span>
                        {x.receiptNumber && <div className="font-mono text-xs text-muted">{x.receiptNumber}</div>}
                      </TD>
                      <TD>
                        <Badge tone={s.tone}>{s.label}</Badge>
                        {x.failureReason && <div className="mt-0.5 max-w-[200px] truncate text-xs text-muted">{x.failureReason}</div>}
                      </TD>
                      <TD className="tabular text-right font-medium">{formatMoney(x.amountMinor, x.currency)}</TD>
                      <TD className="whitespace-nowrap text-muted">{formatDateTime(x.paidAt ?? x.createdAt)}</TD>
                    </TR>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => withParams("/admin/billing", sp, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}
