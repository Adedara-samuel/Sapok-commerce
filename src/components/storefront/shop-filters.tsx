"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Dialog as D } from "radix-ui";
import { SlidersHorizontal, X } from "lucide-react";
import { Select } from "@/components/ui/form";

type Opt = { slug: string; name: string };

function useParams() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === "") next.delete(k);
      else next.set(k, v);
    }
    next.delete("page");
    router.push(`${pathname}?${next.toString()}`, { scroll: false });
  };
  return { sp, set };
}

function FilterBody({ categories, brands, currencySymbol, onDone }: { categories: Opt[]; brands: Opt[]; currencySymbol: string; onDone?: () => void }) {
  const { sp, set } = useParams();
  const [min, setMin] = React.useState(sp.get("min") ?? "");
  const [max, setMax] = React.useState(sp.get("max") ?? "");
  const cat = sp.get("category");
  const brand = sp.get("brand");
  return (
    <div className="flex flex-col gap-7">
      {categories.length > 0 && (
        <fieldset>
          <legend className="mb-3 text-xs font-semibold uppercase tracking-wider">Category</legend>
          <div className="flex flex-col gap-1">
            <button className={`text-left text-sm ${!cat ? "font-semibold" : "sf-muted hover:opacity-80"}`} onClick={() => { set({ category: null }); onDone?.(); }}>
              All products
            </button>
            {categories.map((c) => (
              <button key={c.slug} aria-pressed={cat === c.slug} className={`text-left text-sm ${cat === c.slug ? "font-semibold" : "sf-muted hover:opacity-80"}`} onClick={() => { set({ category: c.slug }); onDone?.(); }}>
                {c.name}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {brands.length > 0 && (
        <fieldset>
          <legend className="mb-3 text-xs font-semibold uppercase tracking-wider">Brand</legend>
          <div className="flex flex-wrap gap-2">
            {brands.map((b) => (
              <button key={b.slug} aria-pressed={brand === b.slug} className="sf-chip" onClick={() => set({ brand: brand === b.slug ? null : b.slug })}>
                {b.name}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend className="mb-3 text-xs font-semibold uppercase tracking-wider">Price ({currencySymbol})</legend>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            set({ min: min || null, max: max || null });
            onDone?.();
          }}
        >
          <input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} placeholder="Min" aria-label="Minimum price" className="sf-input h-10 text-sm" />
          <span className="sf-muted">–</span>
          <input inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} placeholder="Max" aria-label="Maximum price" className="sf-input h-10 text-sm" />
          <button className="sf-btn sf-btn-sm shrink-0">Go</button>
        </form>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xs font-semibold uppercase tracking-wider">Availability</legend>
        <button role="checkbox" aria-checked={sp.get("stock") === "1"} className="sf-chip justify-start" onClick={() => set({ stock: sp.get("stock") === "1" ? null : "1" })}>
          In stock only
        </button>
        <button role="checkbox" aria-checked={sp.get("sale") === "1"} className="sf-chip justify-start" onClick={() => set({ sale: sp.get("sale") === "1" ? null : "1" })}>
          On sale
        </button>
      </fieldset>
    </div>
  );
}

export function ShopFilters(props: { categories: Opt[]; brands: Opt[]; currencySymbol: string }) {
  return (
    <aside className="hidden w-60 shrink-0 lg:block" aria-label="Filters">
      <FilterBody {...props} />
    </aside>
  );
}

export function ShopToolbar({ total, ...props }: { total: number; categories: Opt[]; brands: Opt[]; currencySymbol: string }) {
  const { sp, set } = useParams();
  const [open, setOpen] = React.useState(false);
  const active = ["category", "brand", "min", "max", "stock", "sale"].filter((k) => sp.get(k)).length;
  return (
    <div className="mb-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <D.Root open={open} onOpenChange={setOpen}>
          <D.Trigger className="sf-chip gap-2 lg:hidden">
            <SlidersHorizontal className="size-4" /> Filters{active ? ` (${active})` : ""}
          </D.Trigger>
          <D.Portal>
            <D.Overlay className="fixed inset-0 z-50 bg-black/40" />
            <D.Content className="sf fixed inset-y-0 left-0 z-50 w-[85vw] max-w-sm overflow-y-auto p-5 shadow-xl data-[state=open]:animate-slide-in-left" style={{ background: "var(--s-bg)" }}>
              <div className="mb-6 flex items-center justify-between">
                <D.Title className="sf-h text-lg">Filters</D.Title>
                <D.Description className="sr-only">Filter products</D.Description>
                <D.Close className="grid size-9 place-items-center" aria-label="Close filters">
                  <X className="size-5" />
                </D.Close>
              </div>
              <FilterBody {...props} onDone={() => setOpen(false)} />
            </D.Content>
          </D.Portal>
        </D.Root>
        <span className="sf-muted text-sm">
          {total.toLocaleString()} product{total === 1 ? "" : "s"}
        </span>
        {active > 0 && (
          <button className="text-sm underline underline-offset-4" onClick={() => set({ category: null, brand: null, min: null, max: null, stock: null, sale: null })}>
            Clear filters
          </button>
        )}
      </div>
      <div className="w-48">
        <Select aria-label="Sort products" value={sp.get("sort") ?? "featured"} onChange={(e) => set({ sort: e.target.value === "featured" ? null : e.target.value })} className="h-10">
          <option value="featured">Featured</option>
          <option value="newest">Newest</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="name">Name</option>
        </Select>
      </div>
    </div>
  );
}
