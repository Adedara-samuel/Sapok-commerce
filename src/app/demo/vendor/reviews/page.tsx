import { ReviewsView, type ReviewsSP } from "@/app/vendor/(dashboard)/reviews/view";
import { demoReviews } from "@/server/demo/vendor-views";
import { pageParam } from "@/lib/url";
import { requireDemo } from "../../gate";

export const metadata = { title: "Reviews" };

export default async function DemoReviewsPage({ searchParams }: { searchParams: Promise<ReviewsSP> }) {
  const s = await requireDemo("/demo/vendor/reviews", "vendor");
  const sp = await searchParams;
  return <ReviewsView base="/demo/vendor" sp={sp} data={demoReviews(s, sp, pageParam(sp.page))} enabled canManage canBill />;
}
