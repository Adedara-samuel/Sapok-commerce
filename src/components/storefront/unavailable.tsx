import { Store } from "lucide-react";

const COPY = {
  offline: { title: "We'll be back soon", text: "This store is temporarily closed." },
  expired: { title: "This store is temporarily unavailable", text: "Please check back soon." },
  suspended: { title: "This store is unavailable", text: "This store isn't accepting orders right now." },
  pending: { title: "Opening soon", text: "This store is being set up and will open shortly." },
} as const;

/** Shown instead of the storefront when it isn't open. Never reveals internal reasons such as billing. */
export function StoreUnavailable({ reason, store, message }: { reason: keyof typeof COPY; store: { name: string; logoUrl: string | null; contactEmail: string | null; contactPhone: string | null }; message: string | null }) {
  const c = COPY[reason];
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#fafaf9] px-6 text-center text-[#171717]">
      {store.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={store.logoUrl} alt={store.name} className="mb-6 h-12 w-auto" />
      ) : (
        <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-[#f0f0ef]">
          <Store className="size-6 text-[#737373]" />
        </div>
      )}
      <h1 className="text-2xl font-semibold tracking-tight">{store.name}</h1>
      <p className="mt-4 text-lg font-medium">{c.title}</p>
      <p className="mt-1 max-w-md text-[#525252]">{reason === "offline" && message ? message : c.text}</p>
      {(store.contactEmail || store.contactPhone) && (
        <p className="mt-6 text-sm text-[#737373]">
          Questions?{" "}
          {store.contactEmail && (
            <a href={`mailto:${store.contactEmail}`} className="underline">
              {store.contactEmail}
            </a>
          )}
          {store.contactEmail && store.contactPhone && " · "}
          {store.contactPhone && (
            <a href={`tel:${store.contactPhone}`} className="underline">
              {store.contactPhone}
            </a>
          )}
        </p>
      )}
    </main>
  );
}
