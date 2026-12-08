"use client";

import * as React from "react";
import Link from "next/link";
import { BadgeCheck, Loader2, MessageSquareQuote, PenLine, Star, Store } from "lucide-react";
import { toast } from "sonner";
import type { ReviewData, ReviewEligibility, ReviewPage } from "@/lib/storefront/types";
import { cn } from "@/lib/utils";
import { useStore } from "./provider";
import { Stars } from "./stars";

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });

function Summary({ page }: { page: ReviewPage }) {
  const { summary } = page;
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-10">
      <div className="flex flex-col items-center gap-1.5 text-center sm:items-start sm:text-left">
        <div className="sf-h tabular text-5xl leading-none">{summary.average.toFixed(1)}</div>
        <Stars value={summary.average} size="md" />
        <div className="sf-muted text-sm">
          {summary.count.toLocaleString()} verified {summary.count === 1 ? "rating" : "ratings"}
        </div>
      </div>
      <ul className="flex flex-1 flex-col gap-1.5" aria-label="Rating breakdown">
        {summary.distribution.map((n, i) => {
          const star = 5 - i;
          const pct = summary.count ? Math.round((n / summary.count) * 100) : 0;
          return (
            <li key={star} className="flex items-center gap-3 text-sm">
              <span className="tabular inline-flex w-7 items-center gap-0.5">
                {star} <Star className="size-3" style={{ color: "var(--s-star, #f5a524)" }} fill="currentColor" strokeWidth={0} aria-hidden />
              </span>
              <span className="relative h-2 flex-1 overflow-hidden rounded-full" style={{ background: "color-mix(in oklab, var(--s-text) 10%, transparent)" }}>
                <span className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700" style={{ width: `${pct}%`, background: "var(--s-star, #f5a524)" }} />
              </span>
              <span className="tabular sf-muted w-8 text-right text-xs">{n}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ReviewItem({ r, storeName, mine }: { r: ReviewData; storeName: string; mine?: boolean }) {
  return (
    <li className="py-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars value={r.rating} />
        {r.title && <span className="font-semibold">{r.title}</span>}
      </div>
      <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed">{r.body}</p>
      <div className="sf-muted mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className="font-medium" style={{ color: "var(--s-text)" }}>{mine ? "You" : r.authorName}</span>
        <span className="inline-flex items-center gap-1" style={{ color: "var(--s-success, #138a52)" }}>
          <BadgeCheck className="size-3.5" aria-hidden /> Verified purchase
        </span>
        <span>{fmtDate(r.createdAt)}</span>
      </div>
      {r.vendorReply && (
        <div className="mt-3 border-l-2 py-1 pl-3 text-sm" style={{ borderColor: "var(--s-primary)" }}>
          <div className="mb-0.5 inline-flex items-center gap-1.5 text-xs font-semibold">
            <Store className="size-3.5" aria-hidden /> Reply from {storeName}
          </div>
          <p className="sf-muted whitespace-pre-line">{r.vendorReply}</p>
        </div>
      )}
    </li>
  );
}

function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [hover, setHover] = React.useState(0);
  const labels = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
  const shown = hover || value;
  return (
    <div className="flex items-center gap-3">
      <div role="radiogroup" aria-label="Your rating" className="flex" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onMouseEnter={() => setHover(n)}
            onFocus={() => setHover(n)}
            onBlur={() => setHover(0)}
            onClick={() => onChange(n)}
            className="rounded p-0.5 transition-transform hover:scale-110 focus-visible:outline-2"
          >
            <Star className="size-7" style={{ color: n <= shown ? "var(--s-star, #f5a524)" : "color-mix(in oklab, var(--s-text) 22%, transparent)" }} fill="currentColor" strokeWidth={0} />
          </button>
        ))}
      </div>
      <span className="sf-muted text-sm">{labels[shown]}</span>
    </div>
  );
}

function ReviewForm({ productId, initial, onDone, onCancel }: { productId: string; initial?: ReviewData; onDone: (r: ReviewData) => void; onCancel?: () => void }) {
  const { actions, site } = useStore();
  const [rating, setRating] = React.useState(initial?.rating ?? 0);
  const [title, setTitle] = React.useState(initial?.title ?? "");
  const [body, setBody] = React.useState(initial?.body ?? "");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) return setError("Choose a star rating");
    if (body.trim().length < 10) return setError("Tell other shoppers a little more (at least 10 characters)");
    setBusy(true);
    setError(null);
    const r = await actions.submitReview(site, productId, { rating, title, body });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    toast.success(r.message ?? "Review saved");
    onDone(r.data);
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 border p-5 sf-border sf-radius sf-surface">
      <StarPicker value={rating} onChange={setRating} />
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Headline <span className="sf-muted font-normal">(optional)</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="Sum it up in a few words" className="sf-input" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Your review
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} rows={4} placeholder="What did you like? How was the fit, quality or delivery?" className="sf-input min-h-28 resize-y" />
      </label>
      {error && <p className="text-sm" role="alert" style={{ color: "var(--s-danger, #c2312f)" }}>{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="sf-btn" disabled={busy}>
          {busy && <Loader2 className="size-4 animate-spin" />} {initial ? "Update review" : "Post review"}
        </button>
        {onCancel && <button type="button" className="sf-btn sf-btn-outline" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export function ProductReviews({ productId, productSlug, initial }: { productId: string; productSlug: string; initial: ReviewPage }) {
  const { actions, site, href, storeName, customer } = useStore();
  const [page, setPage] = React.useState(initial);
  const [items, setItems] = React.useState(initial.items);
  const [status, setStatus] = React.useState<ReviewEligibility | null>(null);
  const [writing, setWriting] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);

  React.useEffect(() => {
    let live = true;
    void actions.reviewStatus(site, productId).then((r) => live && r.ok && setStatus(r.data));
    return () => {
      live = false;
    };
  }, [actions, site, productId, customer?.id]);

  const refresh = async () => {
    const r = await actions.reviews(site, productId, 1);
    if (r.ok) {
      setPage(r.data);
      setItems(r.data.items);
    }
  };
  const more = async () => {
    setLoadingMore(true);
    const r = await actions.reviews(site, productId, page.page + 1);
    setLoadingMore(false);
    if (r.ok) {
      setPage(r.data);
      setItems((x) => [...x, ...r.data.items.filter((n) => !x.some((o) => o.id === n.id))]);
    }
  };

  const mine = status?.status === "reviewed" ? status.review : null;
  const others = items.filter((r) => r.id !== mine?.id);

  return (
    <section id="reviews" className="mt-16 scroll-mt-24 border-t pt-12 sf-border">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h2 className="sf-h text-2xl">Ratings &amp; reviews</h2>
        {status?.status === "eligible" && !writing && (
          <button className="sf-btn sf-btn-sm" onClick={() => setWriting(true)}>
            <PenLine className="size-4" /> Write a review
          </button>
        )}
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div className="flex flex-col gap-6">
          {page.summary.count > 0 ? (
            <Summary page={page} />
          ) : (
            <div className="flex flex-col items-start gap-2">
              <MessageSquareQuote className="size-8 opacity-40" aria-hidden />
              <p className="font-medium">No reviews yet</p>
              <p className="sf-muted text-sm">Reviews come only from shoppers who received this product.</p>
            </div>
          )}
          <div className="sf-muted text-sm">
            {status?.status === "signed_out" && (
              <p>
                Bought this?{" "}
                <Link href={href(`/account/login?next=${encodeURIComponent(`/products/${productSlug}`)}`)} className="font-medium underline underline-offset-2" style={{ color: "var(--s-text)" }}>
                  Sign in
                </Link>{" "}
                to share your experience.
              </p>
            )}
            {status?.status === "not_purchased" && <p>You can review this product after an order containing it has been delivered to you.</p>}
          </div>
        </div>

        <div className="min-w-0">
          {writing && (
            <ReviewForm
              productId={productId}
              initial={mine ?? undefined}
              onCancel={() => setWriting(false)}
              onDone={(r) => {
                setWriting(false);
                setStatus({ status: "reviewed", review: r });
                void refresh();
              }}
            />
          )}
          {mine && !writing && (
            <div className="mb-2 border p-4 sf-border sf-radius">
              <div className="mb-1 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider">Your review</span>
                <button className="text-sm font-medium underline underline-offset-2" onClick={() => setWriting(true)}>
                  Edit
                </button>
              </div>
              <ul>
                <ReviewItem r={mine} storeName={storeName} mine />
              </ul>
            </div>
          )}
          {others.length > 0 && (
            <ul className={cn("divide-y", !writing && !mine && "-mt-5")} style={{ borderColor: "var(--s-border)" }}>
              {others.map((r) => (
                <ReviewItem key={r.id} r={r} storeName={storeName} />
              ))}
            </ul>
          )}
          {page.page * page.pageSize < page.total && (
            <button className="sf-btn sf-btn-outline mt-4" onClick={more} disabled={loadingMore}>
              {loadingMore && <Loader2 className="size-4 animate-spin" />} Show more reviews
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
