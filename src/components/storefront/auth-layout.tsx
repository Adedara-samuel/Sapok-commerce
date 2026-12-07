import { Check } from "lucide-react";
import type { ThemeConfig } from "@/lib/themes/schema";

/** Split sign-in layout: the store's own imagery beside a focused form card. */
export function StoreAuthLayout({ theme, storeName, title, subtitle, children }: { theme: ThemeConfig; storeName: string; title: string; subtitle: string; children: React.ReactNode }) {
  const hero = theme.sections.find((s) => s.type === "hero" && s.imageUrl) as { imageUrl?: string } | undefined;
  const image = hero?.imageUrl || theme.sections.flatMap((s) => (s.type === "collection-feature" && s.imageUrl ? [s.imageUrl] : [])).at(0);
  return (
    <div className="mx-auto grid max-w-6xl gap-0 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:py-14">
      {image && (
        <aside className="relative hidden overflow-hidden lg:block lg:rounded-l-[var(--s-radius)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/10" />
          <div className="relative flex h-full flex-col justify-end p-10 text-white">
            <div className="sf-h text-3xl" style={{ color: "#fff" }}>{storeName}</div>
            <ul className="mt-5 flex flex-col gap-2.5 text-sm text-white/90">
              {["Track your orders in one place", "Save addresses for faster checkout", "Keep a wishlist of favourites"].map((t) => (
                <li key={t} className="flex items-center gap-2.5">
                  <span className="grid size-5 place-items-center rounded-full bg-white/20">
                    <Check className="size-3" />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      )}
      <section className={`flex items-center justify-center border p-6 sm:p-10 sf-border sf-surface ${image ? "lg:rounded-r-[var(--s-radius)] lg:border-l-0" : "mx-auto w-full max-w-lg sf-radius"}`}>
        <div className="w-full max-w-sm">
          <h1 className="sf-h text-3xl">{title}</h1>
          <p className="sf-muted mt-2 text-sm">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="sf-muted mt-8 text-center text-xs">Your details are only shared with {storeName} to process your orders.</p>
        </div>
      </section>
    </div>
  );
}
