import Link from "next/link";
import { Star } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { withParams } from "@/lib/url";
import { Badge, Card, EmptyState, Notice, PageHeader, Pagination, StatCard } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { FilterBar, SelectFilter } from "@/components/app/filters";
import { Stars } from "@/components/storefront/stars";
import { ReviewReply, ReviewVisibility } from "./controls";

export type ReviewsSP = { status?: string; rating?: string; page?: string };
export type ReviewsData = {
  average: number;
  published: number;
  rows: { id: string; rating: number; title: string | null; body: string; status: string; authorName: string; createdAt: Date | string; vendorReply: string | null; product: { id: string; name: string } }[];
  total: number;
  page: number;
  pageSize: number;
};

export function ReviewsView({ base, sp, data, enabled, canManage, canBill }: { base: string; sp: ReviewsSP; data: ReviewsData; enabled: boolean; canManage: boolean; canBill: boolean }) {
  const filtered = Boolean(sp.status && sp.status !== "all") || Boolean(sp.rating && sp.rating !== "all");
  return (
    <>
      <PageHeader title="Oja Reviews" description="Ratings and reviews from shoppers who received their order. Hide anything inappropriate and reply publicly." />

      {!enabled && (
        <Notice
          tone="brand"
          title="Product reviews aren't included in your plan"
          className="mb-6"
          action={
            canBill ? (
              <Button size="sm" asChild>
                <a href={`${base}/billing`}>See plans</a>
              </Button>
            ) : undefined
          }
        >
          Upgrade to Business to show verified-buyer star ratings on your product cards and pages. Ratings build trust and help shoppers decide.
        </Notice>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <StatCard label="Average rating" value={data.published ? `${data.average.toFixed(1)} / 5` : "—"} hint={data.published ? "Across visible reviews" : "No reviews yet"} />
        <StatCard label="Visible reviews" value={data.published.toLocaleString()} hint="Shown on your store" />
      </div>

      <Card>
        <FilterBar>
          <SelectFilter
            param="status"
            label="Status"
            options={[
              { value: "all", label: "All reviews" },
              { value: "PUBLISHED", label: "Visible" },
              { value: "HIDDEN", label: "Hidden" },
            ]}
          />
          <SelectFilter param="rating" label="Rating" options={[{ value: "all", label: "Any rating" }, ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n > 1 ? "s" : ""}` }))]} />
        </FilterBar>

        {data.rows.length === 0 ? (
          <EmptyState
            icon={Star}
            title={filtered ? "No reviews match" : "No reviews yet"}
            description={filtered ? "Try a different filter." : "Shoppers can review a product after their order is delivered. Their reviews will appear here."}
          />
        ) : (
          <>
            <ul className="divide-y divide-line">
              {data.rows.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Stars value={r.rating} size="sm" />
                      {r.title && <span className="font-medium text-ink">{r.title}</span>}
                      {r.status === "HIDDEN" && <Badge tone="warning">Hidden</Badge>}
                    </div>
                    <p className="mt-1.5 whitespace-pre-line text-sm text-ink-2">{r.body}</p>
                    <p className="mt-2 text-xs text-muted">
                      {r.authorName} · {formatDate(r.createdAt)} · on{" "}
                      <Link href={`${base}/products/${r.product.id}`} className="font-medium text-ink-2 hover:underline">
                        {r.product.name}
                      </Link>
                    </p>
                    <ReviewReply reviewId={r.id} reply={r.vendorReply} canManage={canManage} />
                  </div>
                  <div className="shrink-0">
                    <ReviewVisibility reviewId={r.id} hidden={r.status === "HIDDEN"} canManage={canManage} />
                  </div>
                </li>
              ))}
            </ul>
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} hrefFor={(p) => withParams(`${base}/reviews`, sp, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}
