import Link from "next/link";
import { CalendarCheck, Mail, Phone } from "lucide-react";
import { requirePlatformUser } from "@/server/auth/platform";
import { listDemoRequests } from "@/server/marketing/demo-requests";
import { formatDate, formatDateTime } from "@/lib/utils";
import { pageParam, withParams } from "@/lib/url";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, Pagination } from "@/components/ui/primitives";
import { FilterBar, SelectFilter } from "@/components/app/filters";
import { LeadNotes, LeadStatus } from "./lead-controls";

export const metadata = { title: "Demo requests" };

const LABEL: Record<string, string> = { NEW: "New", CONTACTED: "Contacted", SCHEDULED: "Demo scheduled", CONVERTED: "Became a vendor", CLOSED: "Closed" };

export default async function DemoRequestsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await requirePlatformUser(["SUPER_ADMIN", "PLATFORM_ADMIN", "SUPPORT"]);
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const { rows, total, pageSize, counts } = await listDemoRequests({ status: sp.status, page });

  return (
    <>
      <PageHeader title="Demo requests" description="Businesses that asked for a demo on the SAPOK COMMERCE website." />
      <Card>
        <FilterBar>
          <SelectFilter
            param="status"
            label="Status"
            options={[{ value: "all", label: "All requests" }, ...Object.entries(LABEL).map(([value, label]) => ({ value, label: `${label} (${counts[value] ?? 0})` }))]}
          />
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState icon={CalendarCheck} title="No demo requests" description="Requests from the website's Book a demo form appear here." />
        ) : (
          <>
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.id} className="grid gap-4 px-5 py-5 lg:grid-cols-[1.2fr_1fr_220px]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-semibold text-ink">{r.businessName}</span>
                      <span className="text-sm text-muted">{r.category ?? "Category not given"}</span>
                    </div>
                    <div className="mt-1 text-sm text-ink-2">{r.name}</div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                      <a href={`mailto:${r.email}`} className="inline-flex items-center gap-1 text-brand hover:underline">
                        <Mail className="size-3.5" /> {r.email}
                      </a>
                      {r.phone && (
                        <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1 text-brand hover:underline">
                          <Phone className="size-3.5" /> {r.phone}
                        </a>
                      )}
                    </div>
                    {r.message && <p className="mt-2 whitespace-pre-wrap text-sm text-ink-2">{r.message}</p>}
                    <div className="mt-2 text-xs text-muted">
                      Received {formatDateTime(r.createdAt)} · Preferred: {r.preferredDate ? `${formatDate(r.preferredDate)}${r.preferredTime ? ` at ${r.preferredTime} WAT` : ""}` : "any time"} · Orders/month: {r.monthlyOrders ?? "not sure"}
                    </div>
                  </div>
                  <LeadNotes id={r.id} notes={r.notes} />
                  <div className="flex flex-col gap-2 lg:items-end">
                    <LeadStatus id={r.id} status={r.status} />
                    {r.status !== "CONVERTED" && (
                      <Button variant="ghost" size="sm" asChild>
                        <Link href="/admin/vendors/new">Create vendor</Link>
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => withParams("/admin/demo-requests", sp, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}
