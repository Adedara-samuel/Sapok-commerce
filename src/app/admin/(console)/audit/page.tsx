import Link from "next/link";
import { FileClock } from "lucide-react";
import { requirePlatformUser } from "@/server/auth/platform";
import { listAudit } from "@/server/platform/queries";
import { parseRange } from "@/lib/range";
import { formatDateTime, titleCase } from "@/lib/utils";
import { pageParam, withParams } from "@/lib/url";
import { Card, EmptyState, PageHeader, Pagination } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { DateRangeFilter, FilterBar, SearchFilter, SelectFilter } from "@/components/app/filters";

export const metadata = { title: "Audit log" };

type SP = { q?: string; actor?: string; from?: string; to?: string; page?: string };

export default async function AuditPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePlatformUser(["SUPER_ADMIN", "PLATFORM_ADMIN"]);
  const sp = await searchParams;
  const range = parseRange(sp, 30);
  const page = pageParam(sp.page);
  const { rows, total, pageSize } = await listAudit({ action: sp.q, actorType: sp.actor, from: range.from, to: range.to, page, pageSize: 50 });

  return (
    <>
      <PageHeader title="Audit log" description="Append-only record of sensitive actions across the platform. Secrets and passwords are never logged." actions={<DateRangeFilter defaultFrom={range.fromYmd} defaultTo={range.toYmd} />} />
      <Card>
        <FilterBar>
          <SearchFilter placeholder="Filter by action, e.g. vendor.suspend" />
          <SelectFilter
            param="actor"
            label="Actor"
            options={[
              { value: "all", label: "All actors" },
              { value: "platform_user", label: "SAPOK staff" },
              { value: "vendor_user", label: "Vendor staff" },
              { value: "customer", label: "Customers" },
              { value: "system", label: "System" },
            ]}
          />
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState icon={FileClock} title="No entries" description="Nothing matches in this period." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>When</TH>
                  <TH>Actor</TH>
                  <TH>Action</TH>
                  <TH>Details</TH>
                  <TH>Store</TH>
                  <TH>IP</TH>
                </tr>
              </THead>
              <tbody>
                {rows.map((a) => (
                  <TR key={a.id}>
                    <TD className="whitespace-nowrap text-muted">{formatDateTime(a.createdAt)}</TD>
                    <TD>
                      <div className="text-ink">{a.actorName ?? "—"}</div>
                      <div className="text-xs text-muted">{titleCase(a.actorType)}</div>
                    </TD>
                    <TD className="font-mono text-xs">{a.action}</TD>
                    <TD className="max-w-[360px]">
                      <div className="truncate text-ink-2" title={a.summary ?? undefined}>
                        {a.summary ?? `${a.entityType}${a.entityId ? ` ${a.entityId.slice(0, 8)}` : ""}`}
                      </div>
                    </TD>
                    <TD>
                      {a.tenantId ? (
                        <Link href={`/admin/vendors/${a.tenantId}`} className="text-ink hover:underline">
                          {a.tenantName ?? "Store"}
                        </Link>
                      ) : (
                        <span className="text-muted">Platform</span>
                      )}
                    </TD>
                    <TD className="font-mono text-xs text-muted">{a.ipAddress ?? "—"}</TD>
                  </TR>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => withParams("/admin/audit", sp, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}
