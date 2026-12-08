import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Read-only star rating with partial fill (e.g. 4.3 → four full stars and a 30% star). */
export function Stars({ value, size = "sm", className }: { value: number; size?: "xs" | "sm" | "md" | "lg"; className?: string }) {
  const px = { xs: "size-3", sm: "size-3.5", md: "size-4", lg: "size-6" }[size];
  return (
    <span className={cn("inline-flex items-center gap-px", className)} role="img" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className={cn("relative inline-block", px)} aria-hidden>
            <Star className={cn("absolute inset-0", px)} style={{ color: "var(--s-star, #f5a524)", opacity: 0.28 }} strokeWidth={0} fill="currentColor" />
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star className={px} style={{ color: "var(--s-star, #f5a524)" }} strokeWidth={0} fill="currentColor" />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

/** Compact "★ 4.6 (23)" used on product cards. */
export function RatingLine({ rating, className }: { rating: { average: number; count: number }; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs", className)}>
      <Stars value={rating.average} size="xs" />
      <span className="tabular sf-muted">({rating.count.toLocaleString()})</span>
    </span>
  );
}
