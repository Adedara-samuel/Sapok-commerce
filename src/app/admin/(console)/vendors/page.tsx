import Link from "next/link";
import { Building2, Plus } from "lucide-react";
import { requirePlatformUser } from "@/server/auth/platform";
import { listVendors } from "@/server/platform/vendors";
import { listPlans } from "@/server/billing/plans";
import { BUSINESS_CATEGORIES } from "@/lib/nigeria";
import { LICENSE_LABEL, type LicenseStatusKey } from "@/lib/licensing";
import { LICENSE_TONE, TENANT_STATUS, statusOf } from "@/lib/status";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Avatar, Badge, Card, EmptyState, PageHeader, Pagination } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { FilterBar, SearchFilter, SelectFilter } from "@/components/app/filters";

export const metadata = { title: "Vendors" };

type SP = { q?: string; status?: string; category?: string; plan?: string; page?: string };

export default async function VendorsPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePlatformUser();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const [{ rows, total, pageSize }, plans] = await Promise.all([
    listVendors({ search: sp.q, status: sp.status, category: sp.category, plan: sp.plan, page }),
    listPlans(),
  ]);
  const filtered = Boolean(sp.q || (sp.status && sp.status !== "all") || (sp.category && sp.category !== "all") || (sp.plan && sp.plan !== "all"));
  const hrefFor = (p: number) => {
    const qs = new URLSearchParams(Object.entries({ ...sp, page: String(p) }).filter(([, v]) => v) as [string, string][]);
    return `/admin/vendors?${qs}`;
  };

  return (
    <>
      <PageHeader
        title="Vendors"
        description="Every store on SAPOK COMMERCE. Vendors are created by SAPOK staff after onboarding."
        actions={
          <Button asChild>
            <Link href="/admin/vendors/new">
              <Plus /> Create vendor
            </Link>
          </Button>
        }
      />
      <Card>
        <FilterBar>
          <SearchFilter placeholder="Search name, email or subdomain" />
          <SelectFilter
            param="status"
            label="Status"
            options={[{ value: "all", label: "All statuses" }, ...Object.entries(TENANT_STATUS).map(([value, s]) => ({ value, label: s.label }))]}
          />
          <SelectFilter param="plan" label="Plan" options={[{ value: "all", label: "All plans" }, ...plans.map((p) => ({ value: p.id, label: p.name }))]} />
          <SelectFilter param="category" label="Category" options={[{ value: "all", label: "All categories" }, ...BUSINESS_CATEGORIES.map((c) => ({ value: c, label: c }))]} />
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={filtered ? "No vendors match these filters" : "No vendors yet"}
            description={filtered ? "Try a different search or clear the filters." : "Create the first store after onboarding a business."}
            action={
              filtered ? (
                <Button variant="secondary" asChild>
                  <Link href="/admin/vendors">Clear filters</Link>
                </Button>
              ) : (
                <Button asChild>
                  <Link href="/admin/vendors/new">
                    <Plus /> Create vendor
                  </Link>
                </Button>
              )
            }
          />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>Store</TH>
                  <TH>Subdomain</TH>
                  <TH>Status</TH>
                  <TH>License</TH>
                  <TH className="text-right">Products</TH>
                  <TH className="text-right">Orders</TH>
                  <TH>Created</TH>
                </tr>
              </THead>
              <tbody>
                {rows.map((v) => {
                  const st = statusOf(TENANT_STATUS, v.status);
                  const ls = v.license?.status as LicenseStatusKey | undefined;
                  return (
                    <TR key={v.id}>
                      <TD>
                        <Link href={`/admin/vendors/${v.id}`} className="flex items-center gap-3">
                          <Avatar name={v.businessName} src={v.logoUrl} size={32} />
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-ink hover:underline">{v.businessName}</span>
                            <span className="block truncate text-xs text-muted">
                              {v.ownerName} · {v.category}
                            </span>
                          </span>
                        </Link>
                      </TD>
                      <TD className="font-mono text-[13px] text-ink-2">{v.domains[0]?.hostname ?? v.slug}</TD>
                      <TD>
                        <Badge tone={st.tone} dot>
                          {st.label}
                        </Badge>
                      </TD>
                      <TD>
                        {ls ? (
                          <span className="flex flex-col gap-0.5">
                            <Badge tone={LICENSE_TONE[ls]}>{LICENSE_LABEL[ls]}</Badge>
                            <span className="text-xs text-muted">
                              {v.planName ?? "No plan"}
                              {v.license?.expiresAt ? ` · until ${formatDate(v.license.expiresAt)}` : ""}
                            </span>
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </TD>
                      <TD className="tabular text-right">{v._count.products.toLocaleString()}</TD>
                      <TD className="tabular text-right">{v._count.orders.toLocaleString()}</TD>
                      <TD className="whitespace-nowrap text-muted">{formatDate(v.createdAt)}</TD>
                    </TR>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={pageSize} total={total} hrefFor={hrefFor} />
          </>
        )}
      </Card>
    </>
  );
}
