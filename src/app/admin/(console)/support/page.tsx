import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { requirePlatformUser } from "@/server/auth/platform";
import { listTickets } from "@/server/support/service";
import { TICKET_STATUS, statusOf } from "@/lib/status";
import { formatDateTime } from "@/lib/utils";
import { pageParam, withParams } from "@/lib/url";
import { Badge, Card, EmptyState, PageHeader, Pagination } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { FilterBar, SelectFilter } from "@/components/app/filters";

export const metadata = { title: "Support" };

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await requirePlatformUser(["SUPER_ADMIN", "PLATFORM_ADMIN", "SUPPORT"]);
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const { rows, total, pageSize } = await listTickets({ status: sp.status, page });
  return (
    <>
      <PageHeader title="Support" description="Requests from vendors. Priority follows each store's plan." />
      <Card>
        <FilterBar>
          <SelectFilter param="status" label="Status" options={[{ value: "all", label: "All tickets" }, ...Object.entries(TICKET_STATUS).map(([value, s]) => ({ value, label: s.label }))]} />
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState icon={LifeBuoy} title="No tickets" description="Vendor support requests will appear here." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>Subject</TH>
                  <TH>Store</TH>
                  <TH>Priority</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Messages</TH>
                  <TH>Updated</TH>
                </tr>
              </THead>
              <tbody>
                {rows.map((t) => {
                  const s = statusOf(TICKET_STATUS, t.status);
                  return (
                    <TR key={t.id}>
                      <TD>
                        <Link href={`/admin/support/${t.id}`} className="font-medium text-ink hover:underline">
                          {t.subject}
                        </Link>
                      </TD>
                      <TD>{t.tenant.businessName}</TD>
                      <TD>{t.priority === "high" ? <Badge tone="warning">Priority</Badge> : <span className="text-muted">Normal</span>}</TD>
                      <TD>
                        <Badge tone={s.tone}>{s.label}</Badge>
                      </TD>
                      <TD className="tabular text-right">{t._count.messages}</TD>
                      <TD className="whitespace-nowrap text-muted">{formatDateTime(t.updatedAt)}</TD>
                    </TR>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => withParams("/admin/support", sp, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}
