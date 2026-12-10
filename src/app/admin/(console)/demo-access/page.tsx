import { KeyRound, Receipt } from "lucide-react";
import { requirePlatformUser } from "@/server/auth/platform";
import { demoOffer, listDemoPasses } from "@/server/marketing/demo-pass";
import { integrations } from "@/server/env";
import { formatMoney } from "@/lib/money";
import { formatDate, formatDateTime } from "@/lib/utils";
import { pageParam, withParams } from "@/lib/url";
import { Badge, Card, EmptyState, Notice, PageHeader, Pagination, StatCard } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { FilterBar, SearchFilter } from "@/components/app/filters";
import { GrantDemoDialog, PassActions } from "./controls";

export const metadata = { title: "Demo access" };

export default async function DemoAccessPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requirePlatformUser(["SUPER_ADMIN", "PLATFORM_ADMIN", "FINANCE"]);
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const [{ rows, total, pageSize, active }, offer] = await Promise.all([listDemoPasses({ search: sp.q, page }), demoOffer()]);
  const now = new Date();

  return (
    <>
      <PageHeader
        title="Demo access"
        description="Everyone who can open the live demo. Paid by bank transfer? Upload the receipt and grant access here: they get a private link by email."
        actions={<GrantDemoDialog defaultAmountNaira={offer.feeMinor / 100} defaultDays={offer.days} />}
      />
      {!integrations().cloudinary && (
        <Notice tone="warning" title="Receipt uploads need Cloudinary" className="mb-6">
          Cloudinary isn&apos;t configured, so you can paste a link to the receipt image instead of uploading it.
        </Notice>
      )}
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Active now" value={active.toLocaleString()} hint="People who can open the demo today" />
        <StatCard label="Demo price" value={formatMoney(offer.feeMinor, "NGN")} hint={`${offer.days} days of access`} />
      </section>
      <Card>
        <FilterBar>
          <SearchFilter placeholder="Name, email or reference" />
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState icon={KeyRound} title="No demo access yet" description="Passes bought online and access you grant from receipts appear here." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>Person</TH>
                  <TH>Paid</TH>
                  <TH>Access</TH>
                  <TH>Receipt</TH>
                  <TH className="text-right">Actions</TH>
                </tr>
              </THead>
              <tbody>
                {rows.map((p) => {
                  const isActive = !!p.expiresAt && p.expiresAt > now;
                  return (
                    <TR key={p.id}>
                      <TD>
                        <div className="font-medium text-ink">{p.name}</div>
                        <a href={`mailto:${p.email}`} className="text-xs text-brand hover:underline">{p.email}</a>
                        <div className="font-mono text-[11px] text-muted">{p.reference}</div>
                      </TD>
                      <TD>
                        <div className="tabular font-medium">{p.amountMinor > 0 ? formatMoney(p.amountMinor, p.currency) : "Free"}</div>
                        <div className="text-xs text-muted">
                          {p.method === "MANUAL" ? `Bank transfer · granted by ${p.grantedBy ?? "admin"}` : "Paystack"}
                        </div>
                        <div className="text-xs text-muted">{formatDateTime(p.paidAt ?? p.createdAt)}</div>
                      </TD>
                      <TD>
                        <Badge tone={isActive ? "success" : "neutral"}>{isActive ? "Active" : "Ended"}</Badge>
                        {p.expiresAt && <div className="mt-0.5 text-xs text-muted">{isActive ? "Until" : "Ended"} {formatDate(p.expiresAt)}</div>}
                        {p.note && <div className="mt-0.5 max-w-[220px] truncate text-xs text-muted" title={p.note}>{p.note}</div>}
                      </TD>
                      <TD>
                        {p.receiptUrl ? (
                          <a href={p.receiptUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-brand hover:underline">
                            <Receipt className="size-4" /> View
                          </a>
                        ) : (
                          <span className="text-xs text-muted">{p.method === "MANUAL" ? "None" : "Online"}</span>
                        )}
                      </TD>
                      <TD className="text-right">
                        <PassActions id={p.id} active={isActive} />
                      </TD>
                    </TR>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(n) => withParams("/admin/demo-access", sp, { page: n })} />
          </>
        )}
      </Card>
    </>
  );
}
