import "server-only";
import { z } from "zod";
import { db } from "../db";
import { Errors } from "../errors";
import { audit, type Actor } from "../audit";
import { enforceRateLimit } from "../rate-limit";
import { requireFeature } from "../entitlements/service";
import type { ReviewData, ReviewEligibility, ReviewPage, ReviewSummary } from "@/lib/storefront/types";

/**
 * Product reviews. Only shoppers who RECEIVED the product (a delivered order in
 * this store) can review it — every review is a verified purchase. One review per
 * shopper per product; they may edit it. Vendors can hide reviews and reply, but
 * cannot edit what a shopper wrote.
 */

export const reviewInput = z.object({
  rating: z.number().int().min(1, "Choose a star rating").max(5),
  title: z.string().trim().max(100).optional().or(z.literal("")),
  body: z.string().trim().min(10, "Tell other shoppers a little more (at least 10 characters)").max(2000),
});

type Row = { id: string; rating: number; title: string | null; body: string; authorName: string; createdAt: Date; vendorReply: string | null; repliedAt: Date | null };

export const toReviewData = (r: Row): ReviewData => ({
  id: r.id,
  rating: r.rating,
  title: r.title,
  body: r.body,
  authorName: r.authorName,
  createdAt: r.createdAt.toISOString(),
  vendorReply: r.vendorReply,
  repliedAt: r.repliedAt?.toISOString() ?? null,
});

/** "Adaeze Okafor" → "Adaeze O." (shoppers' full names are never shown publicly). */
export function publicName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Verified buyer";
  return parts.length === 1 ? parts[0].slice(0, 40) : `${parts[0].slice(0, 40)} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

async function deliveredOrderFor(tenantId: string, customerId: string, productId: string) {
  return db.order.findFirst({
    where: { tenantId, customerId, status: "DELIVERED", items: { some: { productId } } },
    orderBy: { deliveredAt: "desc" },
    select: { id: true },
  });
}

export async function reviewEligibility(tenantId: string, customerId: string | null, productId: string): Promise<ReviewEligibility> {
  if (!customerId) return { status: "signed_out" };
  const existing = await db.productReview.findUnique({ where: { productId_customerId: { productId, customerId } } });
  if (existing && existing.tenantId === tenantId) return { status: "reviewed", review: toReviewData(existing) };
  return (await deliveredOrderFor(tenantId, customerId, productId)) ? { status: "eligible" } : { status: "not_purchased" };
}

export async function submitReview(tenantId: string, customer: { id: string; name: string }, productId: string, raw: z.input<typeof reviewInput>) {
  await requireFeature(tenantId, "reviews");
  await enforceRateLimit(`review:${customer.id}`, 10, 60 * 60);
  const input = reviewInput.parse(raw);
  const product = await db.product.findFirst({ where: { id: productId, tenantId, deletedAt: null }, select: { id: true } });
  if (!product) throw Errors.notFound("Product");
  const order = await deliveredOrderFor(tenantId, customer.id, productId);
  if (!order) throw Errors.forbidden("You can review this product once an order containing it has been delivered to you.");
  const data = { rating: input.rating, title: input.title || null, body: input.body };
  const review = await db.productReview.upsert({
    where: { productId_customerId: { productId, customerId: customer.id } },
    create: { tenantId, productId, customerId: customer.id, orderId: order.id, authorName: publicName(customer.name), ...data },
    update: data,
  });
  return toReviewData(review);
}

const EMPTY: ReviewSummary = { average: 0, count: 0, distribution: [0, 0, 0, 0, 0] };

export async function reviewSummary(tenantId: string, productId: string): Promise<ReviewSummary> {
  const groups = await db.productReview.groupBy({ by: ["rating"], where: { tenantId, productId, status: "PUBLISHED" }, _count: { _all: true } });
  if (!groups.length) return EMPTY;
  const distribution = [5, 4, 3, 2, 1].map((star) => groups.find((g) => g.rating === star)?._count._all ?? 0);
  const count = distribution.reduce((a, b) => a + b, 0);
  const average = groups.reduce((s, g) => s + g.rating * g._count._all, 0) / count;
  return { average: Math.round(average * 10) / 10, count, distribution };
}

export async function listReviews(tenantId: string, productId: string, page = 1, pageSize = 10): Promise<ReviewPage> {
  const where = { tenantId, productId, status: "PUBLISHED" as const };
  const [summary, rows, total] = await Promise.all([
    reviewSummary(tenantId, productId),
    db.productReview.findMany({ where, orderBy: { createdAt: "desc" }, skip: (Math.max(1, page) - 1) * pageSize, take: pageSize }),
    db.productReview.count({ where }),
  ]);
  return { summary, items: rows.map(toReviewData), total, page: Math.max(1, page), pageSize };
}

/** Average rating and count per product, for product cards. */
export async function ratingsFor(tenantId: string, productIds: string[]) {
  if (!productIds.length) return new Map<string, { average: number; count: number }>();
  const rows = await db.productReview.groupBy({
    by: ["productId"],
    where: { tenantId, productId: { in: productIds }, status: "PUBLISHED" },
    _avg: { rating: true },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.productId, { average: Math.round((r._avg.rating ?? 0) * 10) / 10, count: r._count._all }]));
}

/* ── Vendor moderation ───────────────────────────────────────────────── */

export async function listVendorReviews(tenantId: string, q: { status?: string; rating?: number; page?: number }) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = 20;
  const where = {
    tenantId,
    ...(q.status === "PUBLISHED" || q.status === "HIDDEN" ? { status: q.status as "PUBLISHED" | "HIDDEN" } : {}),
    ...(q.rating && q.rating >= 1 && q.rating <= 5 ? { rating: q.rating } : {}),
  };
  const [rows, total, stats] = await Promise.all([
    db.productReview.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { product: { select: { id: true, name: true, slug: true } } },
    }),
    db.productReview.count({ where }),
    db.productReview.aggregate({ where: { tenantId, status: "PUBLISHED" }, _avg: { rating: true }, _count: { _all: true } }),
  ]);
  return { rows, total, page, pageSize, average: stats._avg.rating ?? 0, published: stats._count._all };
}

export async function setReviewStatus(tenantId: string, reviewId: string, status: "PUBLISHED" | "HIDDEN", actor: Actor) {
  const res = await db.productReview.updateMany({ where: { id: reviewId, tenantId }, data: { status } });
  if (!res.count) throw Errors.notFound("Review");
  await audit({ actor, tenantId, action: status === "HIDDEN" ? "review.hidden" : "review.published", entityType: "ProductReview", entityId: reviewId, summary: status === "HIDDEN" ? "Hid a product review" : "Published a product review" });
}

export async function replyToReview(tenantId: string, reviewId: string, replyRaw: string, actor: Actor) {
  const reply = z.string().trim().max(1000).parse(replyRaw);
  const res = await db.productReview.updateMany({ where: { id: reviewId, tenantId }, data: { vendorReply: reply || null, repliedAt: reply ? new Date() : null } });
  if (!res.count) throw Errors.notFound("Review");
  await audit({ actor, tenantId, action: "review.replied", entityType: "ProductReview", entityId: reviewId, summary: reply ? "Replied to a product review" : "Removed a review reply" });
}
