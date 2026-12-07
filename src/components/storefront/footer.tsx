import Link from "next/link";
import type { StoreContext } from "@/lib/storefront/types";
import { sfHref } from "./theme-vars";

const POLICY_PAGES: { key: "about" | "shipping" | "returns" | "privacy" | "terms"; label: string }[] = [
  { key: "about", label: "About us" },
  { key: "shipping", label: "Delivery" },
  { key: "returns", label: "Returns & refunds" },
  { key: "privacy", label: "Privacy" },
  { key: "terms", label: "Terms" },
];

export function StoreFooter({ ctx, categories }: { ctx: StoreContext; categories: { name: string; slug: string }[] }) {
  const s = ctx.store;
  const f = ctx.theme.footer;
  const h = (p: string) => sfHref(ctx.basePath, p, ctx.isDraft);
  const policies = POLICY_PAGES.filter((p) => s.policies[p.key]?.trim());
  const hasFaq = (s.policies.faq?.length ?? 0) > 0;
  const socials = Object.entries(s.socialLinks).filter(([, v]) => v && /^https:\/\//.test(v));
  const bold = f.variant === "bold";
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t sf-border" style={bold ? { background: "var(--s-primary)", color: "var(--s-primary-text)", borderColor: "transparent" } : { background: "var(--s-surface)" }}>
      <div className={`mx-auto max-w-7xl px-4 py-12 sm:px-6 ${f.variant === "simple" ? "flex flex-col items-center gap-6 text-center" : "grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]"}`}>
        <div className="flex flex-col gap-3">
          <div className="sf-h text-xl" style={bold ? { color: "var(--s-primary-text)" } : undefined}>
            {s.name}
          </div>
          {(f.tagline || s.tagline) && <p className={bold ? "max-w-xs text-sm opacity-80" : "sf-muted max-w-xs text-sm"}>{f.tagline || s.tagline}</p>}
          {socials.length > 0 && (
            <ul className="flex flex-wrap gap-3 text-sm">
              {socials.map(([k, v]) => (
                <li key={k}>
                  <a href={v} target="_blank" rel="noopener noreferrer nofollow" className="capitalize underline-offset-4 hover:underline">
                    {k === "x" ? "X" : k}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        {f.variant !== "simple" && (
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider opacity-70">Shop</h3>
            <ul className="flex flex-col gap-2 text-sm">
              <li><Link href={h("/shop")} className="hover:underline">All products</Link></li>
              {categories.slice(0, 5).map((c) => (
                <li key={c.slug}><Link href={h(`/shop?category=${encodeURIComponent(c.slug)}`)} className="hover:underline">{c.name}</Link></li>
              ))}
            </ul>
          </div>
        )}
        <div>
          {f.variant !== "simple" && <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider opacity-70">Help</h3>}
          <ul className={`flex gap-2 text-sm ${f.variant === "simple" ? "flex-wrap justify-center gap-x-5" : "flex-col"}`}>
            <li><Link href={h("/track")} className="hover:underline">Track an order</Link></li>
            <li><Link href={h("/account")} className="hover:underline">My account</Link></li>
            {hasFaq && <li><Link href={h("/pages/faq")} className="hover:underline">FAQ</Link></li>}
            {policies.map((p) => (
              <li key={p.key}><Link href={h(`/pages/${p.key}`)} className="hover:underline">{p.label}</Link></li>
            ))}
          </ul>
        </div>
        {f.variant !== "simple" && (
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider opacity-70">Contact</h3>
            <ul className="flex flex-col gap-2 text-sm">
              {s.contactPhone && <li><a href={`tel:${s.contactPhone}`} className="hover:underline">{s.contactPhone}</a></li>}
              {s.contactEmail && <li><a href={`mailto:${s.contactEmail}`} className="break-all hover:underline">{s.contactEmail}</a></li>}
              {s.whatsapp && <li><a href={`https://wa.me/${s.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="hover:underline">WhatsApp</a></li>}
              {(s.address || s.city) && <li className={bold ? "opacity-80" : "sf-muted"}>{[s.address, s.city, s.state].filter(Boolean).join(", ")}</li>}
              {s.businessHours.length > 0 && (
                <li className={`mt-1 text-xs ${bold ? "opacity-80" : "sf-muted"}`}>
                  {s.businessHours.map((b) => (
                    <div key={b.day}>
                      {b.day.slice(0, 3)}: {b.closed ? "Closed" : `${b.open}–${b.close}`}
                    </div>
                  ))}
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
      <div className="border-t sf-border" style={bold ? { borderColor: "color-mix(in oklab, var(--s-primary-text) 20%, transparent)" } : undefined}>
        <div className={`mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs sm:flex-row sm:justify-between sm:px-6 ${bold ? "opacity-80" : "sf-muted"}`}>
          <span>© {year} {s.name}. Prices in {s.currency}.</span>
          <span>
            Powered by{" "}
            <a href="https://sapoktech.xyz" target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline">
              SAPOK COMMERCE
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
