import Link from "next/link";
import { KeyRound } from "lucide-react";
import { requirePlatformUser } from "@/server/auth/platform";
import { listLicenses } from "@/server/platform/queries";
import { LICENSE_LABEL, type LicenseStatusKey } from "@/lib/licensing";
import { LICENSE_TONE, TENANT_STATUS, statusOf } from "@/lib/status";
import { formatDate } from "@/lib/utils";
import { pageParam, withParams } from "@/lib/url";
import { Badge, Card, EmptyState, PageHeader, Pagination } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { FilterBar, SearchFilter, SelectFilter } from "@/components/app/filters";

export const metadata = { title: "Licenses" };

type SP = { q?: string; status?: string; plan?: string; expiring?: string; page?: string };

function daysLeft(d: Date | null) {
  if (!d) return null;
  return Math.ceil((d.getTime() - Date.now()) / 86_400_000);
}

export default async function LicensesPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePlatformUser();
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const { rows, total, pageSize, plans } = await listLicenses({ search: sp.q, status: sp.status, plan: sp.plan, expiringDays: sp.expiring ? Number(sp.expiring) || undefined : undefined, page });

  return (
    <>
      <PageHeader title="Licenses" description="One license per store. Statuses move automatically with payments and expiry; manual changes are made from the vendor page." />
      <Card>
        <FilterBar>
          <SearchFilter placeholder="Search store" />
          <SelectFilter param="status" label="Status" options={[{ value: "all", label: "All statuses" }, ...Object.entries(LICENSE_LABEL).map(([value, label]) => ({ value, label }))]} />
          <SelectFilter param="plan" label="Plan" options={[{ value: "all", label: "All plans" }, ...plans.map((p) => ({ value: p.id, label: p.name }))]} />
          <SelectFilter
            param="expiring"
            label="Expiry"
            options={[
              { value: "all", label: "Any expiry" },
              { value: "7", label: "Expires within 7 days" },
              { value: "30", label: "Expires within 30 days" },
            ]}
          />
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState icon={KeyRound} title="No licenses match" description="Licenses are created automatically with each vendor." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>Store</TH>
                  <TH>License</TH>
                  <TH>Plan</TH>
                  <TH>Expires</TH>
                  <TH>Store status</TH>
                  <TH>Key</TH>
                </tr>
              </THead>
              <tbody>
                {rows.map((l) => {
                  const s = l.status as LicenseStatusKey;
                  const left = daysLeft(l.expiresAt);
                  const ts = statusOf(TENANT_STATUS, l.tenant.status);
                  return (
                    <TR key={l.id}>
                      <TD>
                        <Link href={`/admin/vendors/${l.tenant.id}`} className="font-medium text-ink hover:underline">
                          {l.tenant.businessName}
                        </Link>
                        <div className="font-mono text-xs text-muted">{l.tenant.slug}</div>
                      </TD>
                      <TD>
                        <Badge tone={LICENSE_TONE[s]}>{LICENSE_LABEL[s]}</Badge>
                        {l.suspendedReason && <div className="mt-0.5 max-w-[220px] truncate text-xs text-muted">{l.suspendedReason}</div>}
                      </TD>
                      <TD>{l.planName ?? "—"}</TD>
                      <TD className="whitespace-nowrap">
                        {l.expiresAt ? formatDate(l.expiresAt) : "No expiry"}
                        {left != null && (
                          <div className={`text-xs ${left < 0 ? "text-danger-strong" : left <= 7 ? "text-warning" : "text-muted"}`}>
                            {left < 0 ? `${-left} days ago` : left === 0 ? "Today" : `in ${left} days`}
                          </div>
                        )}
                        {l.graceEndsAt && s === "GRACE_PERIOD" && <div className="text-xs text-warning">Grace until {formatDate(l.graceEndsAt)}</div>}
                      </TD>
                      <TD>
                        <Badge tone={ts.tone}>{ts.label}</Badge>
                      </TD>
                      <TD className="font-mono text-xs text-muted">{l.licenseKey}</TD>
                    </TR>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => withParams("/admin/licenses", sp, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}
