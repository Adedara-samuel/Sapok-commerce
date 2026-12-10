import Link from "next/link";
import { Mail, MapPin, Phone, Users } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, type OrderStatusKey } from "@/lib/order-status";
import { formatDate, formatDateTime } from "@/lib/utils";
import { withParams } from "@/lib/url";
import { Avatar, Badge, Card, CardBody, CardHeader, EmptyState, PageHeader, Pagination, StatCard } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { FilterBar, SearchFilter, SelectFilter } from "@/components/app/filters";
import { BlockButton, NoteEditor } from "./[id]/controls";

export type CustomersSP = { q?: string; sort?: string; page?: string };
export type CustomerRow = { id: string; name: string; email: string; phone: string | null; isBlocked: boolean; orders: number; spentMinor: number; lastOrderAt: Date | string | null; joinedAt: Date | string };

export function CustomersView({ base, sp, rows, total, page, pageSize, currency: cur }: { base: string; sp: CustomersSP; rows: CustomerRow[]; total: number; page: number; pageSize: number; currency: string }) {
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
                      <Link href={`${base}/customers/${c.id}`} className="flex items-center gap-3">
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
            <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => withParams(`${base}/customers`, sp, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}

export type CustomerDetailData = {
  customer: { id: string; name: string; email: string; phone: string | null };
  membership: { isBlocked: boolean; createdAt: Date | string; marketingOptIn: boolean; notes: string | null };
  stats: { orders: number; spentMinor: number; averageMinor: number; lastOrderAt: Date | string | null };
  orders: { id: string; orderNumber: string; placedAt: Date | string; status: string; itemCount: number; totalMinor: number; currency: string }[];
  addresses: { recipient?: string; line1?: string; area?: string | null; city?: string; state?: string }[];
};

export function CustomerDetailView({ base, d, currency: cur, canEdit }: { base: string; d: CustomerDetailData; currency: string; canEdit: boolean }) {
  return (
    <>
      <PageHeader
        back={{ href: `${base}/customers`, label: "Customers" }}
        title={
          <span className="flex items-center gap-3">
            <Avatar name={d.customer.name} size={36} />
            {d.customer.name}
          </span>
        }
        meta={d.membership.isBlocked ? <Badge tone="danger">Blocked</Badge> : undefined}
        description={`Customer since ${formatDate(d.membership.createdAt)}${d.membership.marketingOptIn ? " · subscribed to marketing" : ""}`}
        actions={canEdit ? <BlockButton customerId={d.customer.id} blocked={d.membership.isBlocked} name={d.customer.name} /> : undefined}
      />
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Paid orders" value={d.stats.orders.toLocaleString()} />
        <StatCard label="Total spent" value={formatMoney(d.stats.spentMinor, cur)} />
        <StatCard label="Average order" value={formatMoney(d.stats.averageMinor, cur)} />
        <StatCard label="Last order" value={d.stats.lastOrderAt ? formatDate(d.stats.lastOrderAt) : "—"} />
      </section>
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title="Orders" />
          {d.orders.length === 0 ? (
            <CardBody className="text-sm text-muted">No orders yet.</CardBody>
          ) : (
            <Table>
              <THead>
                <tr>
                  <TH>Order</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Items</TH>
                  <TH className="text-right">Total</TH>
                </tr>
              </THead>
              <tbody>
                {d.orders.map((o) => (
                  <TR key={o.id}>
                    <TD>
                      <Link href={`${base}/orders/${o.id}`} className="font-medium text-ink hover:underline">
                        {o.orderNumber}
                      </Link>
                      <div className="text-xs text-muted">{formatDateTime(o.placedAt)}</div>
                    </TD>
                    <TD>
                      <Badge tone={ORDER_STATUS_TONE[o.status as OrderStatusKey]}>{ORDER_STATUS_LABEL[o.status as OrderStatusKey]}</Badge>
                    </TD>
                    <TD className="tabular text-right">{o.itemCount}</TD>
                    <TD className="tabular text-right font-medium">{formatMoney(o.totalMinor, o.currency)}</TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Contact" />
            <CardBody className="flex flex-col gap-2 text-sm">
              <a href={`mailto:${d.customer.email}`} className="flex items-center gap-2 text-brand hover:underline">
                <Mail className="size-4" /> {d.customer.email}
              </a>
              {d.customer.phone && (
                <a href={`tel:${d.customer.phone}`} className="flex items-center gap-2 text-ink-2">
                  <Phone className="size-4" /> {d.customer.phone}
                </a>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Delivery addresses" description="Addresses used for orders at your store" />
            <CardBody className="flex flex-col gap-3 text-sm text-ink-2">
              {d.addresses.length === 0 ? (
                <span className="text-muted">None yet.</span>
              ) : (
                d.addresses.map((a, i) => (
                  <address key={i} className="flex gap-2 not-italic">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-muted" />
                    <span>
                      {a.recipient}
                      <br />
                      {a.line1}
                      <br />
                      {[a.area, a.city, a.state].filter(Boolean).join(", ")}
                    </span>
                  </address>
                ))
              )}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Notes" />
            <CardBody>{canEdit ? <NoteEditor customerId={d.customer.id} note={d.membership.notes ?? ""} /> : <p className="text-sm text-ink-2">{d.membership.notes || "No notes."}</p>}</CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
