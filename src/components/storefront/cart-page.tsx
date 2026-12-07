"use client";

import * as React from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { formatMoney } from "@/lib/money";
import { useStore } from "./provider";

export function CartPage() {
  const { cart, setCart, actions, site, href, currency, customer } = useStore();
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState<string | null>(null);

  if (!cart) return <div className="sf-muted py-24 text-center">Loading your cart…</div>;
  if (cart.items.length === 0)
    return (
      <div className="flex flex-col items-center gap-4 py-24 text-center">
        <ShoppingBag className="sf-muted size-12" />
        <h1 className="sf-h text-2xl">Your cart is empty</h1>
        <p className="sf-muted">Find something you love.</p>
        <Link href={href("/shop")} className="sf-btn">Continue shopping</Link>
      </div>
    );

  const setQty = async (variantId: string, q: number) => {
    setBusy(variantId);
    const r = await actions.setQuantity(site, variantId, q);
    setBusy(null);
    if (r.ok) setCart(r.data);
    else toast.error(r.error);
  };
  const applyCoupon = async (value: string | null) => {
    setBusy("coupon");
    const r = await actions.coupon(site, value);
    setBusy(null);
    if (r.ok) {
      setCart(r.data);
      setCode("");
      if (value && !r.data.couponError) toast.success("Code applied");
    } else toast.error(r.error);
  };
  const hasIssues = cart.items.some((i) => i.issue);

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
      <div>
        <h1 className="sf-h mb-6 text-3xl">Your cart</h1>
        <ul className="divide-y border-y sf-border" style={{ borderColor: "var(--s-border)" }}>
          {cart.items.map((it) => (
            <li key={it.variantId} className="flex gap-4 py-5">
              <Link href={href(`/products/${it.slug}`)} className="size-24 shrink-0 overflow-hidden sf-radius sf-surface sm:size-28">
                {it.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.image} alt="" className="size-full object-cover" />
                )}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex justify-between gap-3">
                  <div>
                    <Link href={href(`/products/${it.slug}`)} className="font-medium hover:underline">{it.productName}</Link>
                    {it.variantTitle && <div className="sf-muted text-sm">{it.variantTitle}</div>}
                    <div className="sf-muted tabular text-sm">{formatMoney(it.unitPriceMinor, currency)} each</div>
                  </div>
                  <div className="tabular font-semibold">{formatMoney(it.lineTotalMinor, currency)}</div>
                </div>
                {it.issue && <p className="mt-1 text-sm font-medium text-red-600">{it.issue}</p>}
                <div className="mt-auto flex items-center justify-between pt-3">
                  <div className="flex h-10 items-center rounded-full border sf-border">
                    <button className="grid size-10 place-items-center disabled:opacity-40" disabled={busy === it.variantId} onClick={() => setQty(it.variantId, it.quantity - 1)} aria-label={`Decrease ${it.productName}`}>
                      <Minus className="size-4" />
                    </button>
                    <span className="tabular w-8 text-center">{it.quantity}</span>
                    <button className="grid size-10 place-items-center disabled:opacity-40" disabled={busy === it.variantId || (it.available != null && it.quantity >= it.available)} onClick={() => setQty(it.variantId, it.quantity + 1)} aria-label={`Increase ${it.productName}`}>
                      <Plus className="size-4" />
                    </button>
                  </div>
                  <button className="sf-muted inline-flex items-center gap-1.5 text-sm hover:opacity-70" onClick={() => setQty(it.variantId, 0)}>
                    <Trash2 className="size-4" /> Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <Link href={href("/shop")} className="mt-6 inline-block text-sm underline underline-offset-4">Continue shopping</Link>
      </div>

      <aside className="h-fit border p-6 sf-border sf-radius sf-surface lg:sticky lg:top-24">
        <h2 className="sf-h mb-4 text-xl">Order summary</h2>
        {cart.couponCode ? (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 text-sm sf-border">
            <span className="inline-flex items-center gap-2 font-medium">
              <Tag className="size-4" /> {cart.couponCode}
            </span>
            <button onClick={() => applyCoupon(null)} className="sf-muted grid size-7 place-items-center" aria-label="Remove code">
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <form
            className="mb-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.trim()) applyCoupon(code.trim());
            }}
          >
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Discount code" aria-label="Discount code" className="sf-input h-10 uppercase" maxLength={32} />
            <button className="sf-btn sf-btn-outline sf-btn-sm h-10" disabled={busy === "coupon" || !code.trim()}>Apply</button>
          </form>
        )}
        {cart.couponError && <p className="mb-3 text-sm text-red-600">{cart.couponError}</p>}
        <dl className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between">
            <dt className="sf-muted">Subtotal ({cart.itemCount} items)</dt>
            <dd className="tabular">{formatMoney(cart.subtotalMinor, currency)}</dd>
          </div>
          {cart.discountMinor > 0 && (
            <div className="flex justify-between">
              <dt className="sf-muted">Discount</dt>
              <dd className="tabular">−{formatMoney(cart.discountMinor, currency)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="sf-muted">Delivery</dt>
            <dd className="sf-muted">At checkout</dd>
          </div>
          <div className="mt-2 flex justify-between border-t pt-3 text-base font-semibold sf-border">
            <dt>Estimated total</dt>
            <dd className="tabular">{formatMoney(cart.subtotalMinor - cart.discountMinor, currency)}</dd>
          </div>
        </dl>
        <Link href={href(customer ? "/checkout" : "/account/login?next=/checkout")} aria-disabled={hasIssues} className={`sf-btn mt-5 w-full ${hasIssues ? "pointer-events-none opacity-50" : ""}`}>
          {customer ? "Checkout" : "Sign in to checkout"}
        </Link>
        {hasIssues && <p className="mt-2 text-center text-xs text-red-600">Update the items marked above to continue.</p>}
        {!customer && <p className="sf-muted mt-2 text-center text-xs">Your cart is saved when you sign in.</p>}
      </aside>
    </div>
  );
}
