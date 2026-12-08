"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog as D } from "radix-ui";
import { Menu, Minus, Plus, Search, ShoppingBag, Trash2, User, X } from "lucide-react";
import type { ThemeConfig } from "@/lib/themes/schema";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useStore } from "./provider";

type NavCat = { name: string; slug: string };

function Logo({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  const { href } = useStore();
  return (
    <Link href={href("/")} className="flex shrink-0 items-center gap-2" aria-label={`${name} home`}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt={name} className="h-9 w-auto max-w-[160px] object-contain" />
      ) : (
        <span className="sf-h text-xl">{name}</span>
      )}
    </Link>
  );
}

function SearchBox({ onDone, autoFocus }: { onDone?: () => void; autoFocus?: boolean }) {
  const { href } = useStore();
  const router = useRouter();
  const [q, setQ] = React.useState("");
  return (
    <form
      role="search"
      className="relative w-full"
      onSubmit={(e) => {
        e.preventDefault();
        const term = q.trim();
        router.push(href(term ? `/shop?q=${encodeURIComponent(term)}` : "/shop"));
        onDone?.();
      }}
    >
      <Search className="sf-muted pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" aria-hidden />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" aria-label="Search products" autoFocus={autoFocus} className="sf-input h-10 pl-9 text-sm" />
    </form>
  );
}

export function StoreHeader({ theme, storeName, logoUrl, categories }: { theme: ThemeConfig; storeName: string; logoUrl: string | null; categories: NavCat[] }) {
  const { href, cart, setCartOpen, customer } = useStore();
  const [menu, setMenu] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const h = theme.header;
  const nav = categories.slice(0, h.navCategoryCount);
  const bold = h.variant === "bold";
  const count = cart?.itemCount ?? 0;

  const icons = (
    <div className="flex items-center gap-1">
      {h.showSearch && (
        <button onClick={() => setSearchOpen((s) => !s)} className="grid size-10 place-items-center rounded-full hover:opacity-70 lg:hidden" aria-label="Search">
          <Search className="size-5" />
        </button>
      )}
      <Link href={href(customer ? "/account" : "/account/login")} className="grid size-10 place-items-center rounded-full hover:opacity-70" aria-label={customer ? "Your account" : "Sign in"}>
        <User className="size-5" />
      </Link>
      <button onClick={() => setCartOpen(true)} className="relative grid size-10 place-items-center rounded-full hover:opacity-70" aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}>
        <ShoppingBag className="size-5" />
        {count > 0 && (
          <span key={count} className="sf-bump absolute right-0.5 top-0.5 grid min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-bold leading-[18px]" style={{ background: bold ? "var(--s-primary-text)" : "var(--s-primary)", color: bold ? "var(--s-primary)" : "var(--s-primary-text)" }}>
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>
    </div>
  );

  const navLinks = (
    <nav aria-label="Categories" className="hidden items-center gap-6 text-sm font-medium lg:flex">
      <Link href={href("/shop")} className="hover:opacity-70">
        Shop all
      </Link>
      {nav.map((c) => (
        <Link key={c.slug} href={href(`/shop?category=${encodeURIComponent(c.slug)}`)} className="hover:opacity-70">
          {c.name}
        </Link>
      ))}
    </nav>
  );

  return (
    <>
      {theme.announcement.enabled && theme.announcement.text && (
        <div className="px-4 py-2 text-center text-[13px] font-medium" style={{ background: "var(--s-accent)", color: "var(--s-primary-text)" }}>
          {theme.announcement.href ? <Link href={href(theme.announcement.href)} className="hover:underline">{theme.announcement.text}</Link> : theme.announcement.text}
        </div>
      )}
      <header
        className={cn("z-30 border-b sf-border", h.sticky && "sticky top-0")}
        style={bold ? { background: "var(--s-primary)", color: "var(--s-primary-text)", borderColor: "transparent" } : { background: "color-mix(in oklab, var(--s-bg) 92%, transparent)", backdropFilter: "blur(8px)" }}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
          <button onClick={() => setMenu(true)} className="grid size-10 place-items-center rounded-full hover:opacity-70 lg:hidden" aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          {h.variant === "centered" ? (
            <>
              <div className="hidden flex-1 lg:block">{navLinks}</div>
              <div className="flex flex-1 justify-center lg:flex-none">
                <Logo name={storeName} logoUrl={logoUrl} />
              </div>
              <div className="flex flex-1 items-center justify-end gap-3">
                {h.showSearch && <div className="hidden w-56 lg:block"><SearchBox /></div>}
                {icons}
              </div>
            </>
          ) : (
            <>
              <Logo name={storeName} logoUrl={logoUrl} />
              <div className="flex flex-1 justify-center">{h.variant !== "minimal" && navLinks}</div>
              {h.showSearch && h.variant !== "minimal" && <div className="hidden w-64 lg:block"><SearchBox /></div>}
              {icons}
            </>
          )}
        </div>
        {searchOpen && (
          <div className="border-t sf-border px-4 py-3 lg:hidden">
            <SearchBox autoFocus onDone={() => setSearchOpen(false)} />
          </div>
        )}
      </header>

      <D.Root open={menu} onOpenChange={setMenu}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-fade-in" />
          <D.Content className="sf fixed inset-y-0 left-0 z-50 flex w-[85vw] max-w-sm flex-col shadow-xl data-[state=open]:animate-slide-in-left" style={{ background: "var(--s-bg)" }}>
            <div className="flex h-16 items-center justify-between border-b sf-border px-4">
              <D.Title className="sf-h text-lg">{storeName}</D.Title>
              <D.Description className="sr-only">Store menu</D.Description>
              <D.Close className="grid size-10 place-items-center rounded-full" aria-label="Close menu">
                <X className="size-5" />
              </D.Close>
            </div>
            {h.showSearch && (
              <div className="p-4">
                <SearchBox onDone={() => setMenu(false)} />
              </div>
            )}
            <nav className="flex flex-col px-2 pb-6" aria-label="Mobile">
              {[{ name: "Shop all", path: "/shop" }, ...categories.map((c) => ({ name: c.name, path: `/shop?category=${encodeURIComponent(c.slug)}` })), { name: customer ? "My account" : "Sign in", path: customer ? "/account" : "/account/login" }, { name: "Track an order", path: "/track" }].map((l) => (
                <Link key={l.path} href={href(l.path)} onClick={() => setMenu(false)} className="rounded-lg px-3 py-3 text-[15px] font-medium hover:opacity-70">
                  {l.name}
                </Link>
              ))}
            </nav>
          </D.Content>
        </D.Portal>
      </D.Root>
      <CartDrawer />
    </>
  );
}

export function CartDrawer() {
  const { cart, cartOpen, setCartOpen, actions, site, setCart, href, currency } = useStore();
  const [busy, setBusy] = React.useState<string | null>(null);
  const setQty = async (variantId: string, q: number) => {
    setBusy(variantId);
    const r = await actions.setQuantity(site, variantId, q);
    setBusy(null);
    if (r.ok) setCart(r.data);
  };
  const items = cart?.items ?? [];
  return (
    <D.Root open={cartOpen} onOpenChange={setCartOpen}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-fade-in" />
        <D.Content className="sf fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col shadow-xl data-[state=open]:animate-slide-in-right" style={{ background: "var(--s-bg)" }}>
          <div className="flex h-16 items-center justify-between border-b sf-border px-5">
            <D.Title className="sf-h text-lg">Your cart{cart?.itemCount ? ` (${cart.itemCount})` : ""}</D.Title>
            <D.Description className="sr-only">Items in your cart</D.Description>
            <D.Close className="grid size-10 place-items-center rounded-full" aria-label="Close cart">
              <X className="size-5" />
            </D.Close>
          </div>
          {items.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
              <ShoppingBag className="sf-muted size-10" />
              <p className="sf-muted">Your cart is empty.</p>
              <Link href={href("/shop")} onClick={() => setCartOpen(false)} className="sf-btn">
                Start shopping
              </Link>
            </div>
          ) : (
            <>
              <ul className="flex-1 divide-y overflow-y-auto px-5 sf-border" style={{ borderColor: "var(--s-border)" }}>
                {items.map((it) => (
                  <li key={it.variantId} className="flex gap-3 py-4">
                    <Link href={href(`/products/${it.slug}`)} onClick={() => setCartOpen(false)} className="size-20 shrink-0 overflow-hidden sf-radius sf-surface">
                      {it.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={it.image} alt="" className="size-full object-cover" />
                      )}
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex justify-between gap-2">
                        <span className="text-sm font-medium">{it.productName}</span>
                        <span className="tabular shrink-0 text-sm font-semibold">{formatMoney(it.lineTotalMinor, currency)}</span>
                      </div>
                      {it.variantTitle && <span className="sf-muted text-xs">{it.variantTitle}</span>}
                      {it.issue && <span className="mt-0.5 text-xs font-medium text-red-600">{it.issue}</span>}
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <div className="flex items-center rounded-full border sf-border" aria-label={`Quantity of ${it.productName}`}>
                          <button className="grid size-8 place-items-center disabled:opacity-40" disabled={busy === it.variantId} onClick={() => setQty(it.variantId, it.quantity - 1)} aria-label="Decrease quantity">
                            <Minus className="size-3.5" />
                          </button>
                          <span className="tabular w-7 text-center text-sm">{it.quantity}</span>
                          <button className="grid size-8 place-items-center disabled:opacity-40" disabled={busy === it.variantId || (it.available != null && it.quantity >= it.available)} onClick={() => setQty(it.variantId, it.quantity + 1)} aria-label="Increase quantity">
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                        <button className="sf-muted inline-flex items-center gap-1 text-xs hover:opacity-70" onClick={() => setQty(it.variantId, 0)}>
                          <Trash2 className="size-3.5" /> Remove
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="border-t px-5 py-4 sf-border">
                <div className="flex justify-between text-sm">
                  <span className="sf-muted">Subtotal</span>
                  <span className="tabular font-semibold">{formatMoney(cart?.subtotalMinor ?? 0, currency)}</span>
                </div>
                {cart && cart.discountMinor > 0 && (
                  <div className="mt-1 flex justify-between text-sm">
                    <span className="sf-muted">Discount ({cart.couponCode})</span>
                    <span className="tabular">−{formatMoney(cart.discountMinor, currency)}</span>
                  </div>
                )}
                <p className="sf-muted mt-1 text-xs">Delivery and taxes are calculated at checkout.</p>
                <div className="mt-4 grid gap-2">
                  <Link href={href("/checkout")} onClick={() => setCartOpen(false)} className="sf-btn w-full">
                    Checkout
                  </Link>
                  <Link href={href("/cart")} onClick={() => setCartOpen(false)} className="sf-btn sf-btn-outline w-full">
                    View cart
                  </Link>
                </div>
              </div>
            </>
          )}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
