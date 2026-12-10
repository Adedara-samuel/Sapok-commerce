import { requireVendor } from "@/server/auth/vendor";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { listVendorReviews } from "@/server/storefront/reviews";
import { hasPermission } from "@/lib/permissions";
import { pageParam } from "@/lib/url";
import { ReviewsView, type ReviewsSP } from "./view";

export const metadata = { title: "Reviews" };

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<ReviewsSP> }) {
  const ctx = await requireVendor("products.view");
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const [ents, data] = await Promise.all([getTenantEntitlements(ctx.tenant.id), listVendorReviews(ctx.tenant.id, { status: sp.status, rating: Number(sp.rating) || undefined, page })]);
  return (
    <ReviewsView
      base="/vendor"
      sp={sp}
      data={data}
      enabled={ents.reviews.enabled}
      canManage={hasPermission(ctx.permissions, "products.manage") && ctx.access === "full"}
      canBill={ctx.permissions.includes("billing.manage")}
    />
  );
}
