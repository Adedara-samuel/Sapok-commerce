/** Store-themed loading skeleton (shown while a storefront page streams in). */
export function StoreSkeleton({ variant = "grid" }: { variant?: "grid" | "product" }) {
  const block = "animate-pulse sf-radius";
  const bg = { background: "color-mix(in oklab, var(--s-text) 7%, var(--s-bg))" };
  if (variant === "product")
    return (
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1.2fr_1fr]" aria-busy="true" aria-label="Loading">
        <div className={`aspect-square ${block}`} style={bg} />
        <div className="flex flex-col gap-4">
          <div className={`h-9 w-3/4 ${block}`} style={bg} />
          <div className={`h-6 w-1/3 ${block}`} style={bg} />
          <div className={`h-20 w-full ${block}`} style={bg} />
          <div className={`h-12 w-full ${block}`} style={bg} />
        </div>
      </div>
    );
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6" aria-busy="true" aria-label="Loading">
      <div className={`mb-8 h-10 w-56 ${block}`} style={bg} />
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-3">
            <div className={`aspect-[3/4] ${block}`} style={{ ...bg, animationDelay: `${i * 80}ms` }} />
            <div className={`h-4 w-4/5 ${block}`} style={bg} />
            <div className={`h-4 w-1/3 ${block}`} style={bg} />
          </div>
        ))}
      </div>
    </div>
  );
}
