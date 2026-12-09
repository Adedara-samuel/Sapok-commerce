import { BadgePercent } from "lucide-react";
import { requireVendor } from "@/server/auth/vendor";
import { listCoupons } from "@/server/discounts/service";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { db } from "@/server/db";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState, Notice, PageHeader } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { CouponDialog, type CouponDraft } from "./coupon-dialog";
import { DeleteCoupon } from "./delete-coupon";

export const metadata = { title: "Discounts" };

export default async function DiscountsPage() {
  const ctx = await requireVendor("discounts.manage");
  const t = ctx.tenant.id;
  const [coupons, ents, products, categories] = await Promise.all([
    listCoupons(t),
    getTenantEntitlements(t),
    db.product.findMany({ where: { tenantId: t, deletedAt: null, status: { not: "ARCHIVED" } }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 500 }),
    db.category.findMany({ where: { tenantId: t }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const enabled = ents.discounts.enabled;
  const canEdit = enabled && ctx.access === "full";
  const cur = ctx.tenant.currency;
  const blank: CouponDraft = { id: null, code: "", description: "", type: "PERCENTAGE", scope: "ORDER", value: 1000, minSubtotalMinor: 0, maxDiscountMinor: null, startsAt: null, endsAt: null, usageLimit: null, perCustomerLimit: 1, productIds: [], categoryIds: [], isActive: true };
  const now = new Date();

  return (
    <>
      <PageHeader title="Oja Deals" description="Coupon codes and promotions customers apply at checkout." actions={canEdit ? <CouponDialog coupon={blank} currency={cur} products={products} categories={categories} /> : undefined} />
      {!enabled && (
        <Notice
          tone="brand"
          title="Discounts aren't included in your plan"
          className="mb-6"
          action={
            ctx.permissions.includes("billing.manage") ? (
              <Button size="sm" asChild>
                <a href="/vendor/billing">See plans</a>
              </Button>
            ) : undefined
          }
        >
          Upgrade to create coupon codes for promotions and loyal customers.
        </Notice>
      )}
      <Card>
        {coupons.length === 0 ? (
          <EmptyState icon={BadgePercent} title="No discount codes yet" description="Create a code like WELCOME10 to reward first-time buyers." action={canEdit ? <CouponDialog coupon={blank} currency={cur} products={products} categories={categories} /> : undefined} />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Code</TH>
                <TH>Discount</TH>
                <TH>Status</TH>
                <TH className="text-right">Used</TH>
                <TH>Active period</TH>
                {canEdit && <TH className="text-right">Actions</TH>}
              </tr>
            </THead>
            <tbody>
              {coupons.map((c) => {
                const expired = c.endsAt && c.endsAt < now;
                const scheduled = c.startsAt && c.startsAt > now;
                const exhausted = c.usageLimit != null && c.usedCount >= c.usageLimit;
                const state = !c.isActive ? { t: "Inactive", tone: "neutral" as const } : expired ? { t: "Expired", tone: "neutral" as const } : exhausted ? { t: "Used up", tone: "neutral" as const } : scheduled ? { t: "Scheduled", tone: "info" as const } : { t: "Active", tone: "success" as const };
                return (
                  <TR key={c.id}>
                    <TD>
                      <div className="font-mono font-medium text-ink">{c.code}</div>
                      {c.description && <div className="text-xs text-muted">{c.description}</div>}
                    </TD>
                    <TD>
                      {c.type === "PERCENTAGE" ? `${c.value / 100}% off` : c.type === "FIXED" ? `${formatMoney(c.value, cur)} off` : "Free delivery"}
                      <div className="text-xs text-muted">
                        {c.scope === "ORDER" ? "Entire order" : c.scope === "PRODUCTS" ? `${c.productIds.length} products` : `${c.categoryIds.length} categories`}
                        {c.minSubtotalMinor ? ` · min ${formatMoney(c.minSubtotalMinor, cur)}` : ""}
                      </div>
                    </TD>
                    <TD>
                      <Badge tone={state.tone}>{state.t}</Badge>
                    </TD>
                    <TD className="tabular text-right">
                      {c.usedCount}
                      {c.usageLimit ? ` / ${c.usageLimit}` : ""}
                    </TD>
                    <TD className="text-xs text-muted">
                      {c.startsAt ? formatDateTime(c.startsAt) : "Now"} → {c.endsAt ? formatDateTime(c.endsAt) : "No end"}
                    </TD>
                    {canEdit && (
                      <TD className="text-right">
                        <div className="inline-flex">
                          <CouponDialog
                            coupon={{
                              id: c.id,
                              code: c.code,
                              description: c.description ?? "",
                              type: c.type,
                              scope: c.scope,
                              value: c.value,
                              minSubtotalMinor: c.minSubtotalMinor,
                              maxDiscountMinor: c.maxDiscountMinor,
                              startsAt: c.startsAt?.toISOString() ?? null,
                              endsAt: c.endsAt?.toISOString() ?? null,
                              usageLimit: c.usageLimit,
                              perCustomerLimit: c.perCustomerLimit,
                              productIds: c.productIds,
                              categoryIds: c.categoryIds,
                              isActive: c.isActive,
                            }}
                            currency={cur}
                            products={products}
                            categories={categories}
                          />
                          <DeleteCoupon id={c.id} code={c.code} />
                        </div>
                      </TD>
                    )}
                  </TR>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
