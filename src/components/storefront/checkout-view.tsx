"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Lock, MapPin, Plus, Store, Truck } from "lucide-react";
import { toast } from "sonner";
import type { AddressData, DeliveryOption } from "@/lib/storefront/types";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useStore } from "./provider";
import { AddressForm } from "./address-form";

type Quote = {
  options: DeliveryOption[];
  issues: { variantId: string; name: string; issue: string | null }[];
  pricing: { subtotalMinor: number; discountMinor: number; shippingMinor: number; taxMinor: number; totalMinor: number; couponError: string | null; couponApplied: string | null };
};

export function CheckoutView({ addresses: initialAddresses }: { addresses: AddressData[] }) {
  const { actions, site, cart, currency, href, customer, paymentsReady, isDemo, whatsappUpdates } = useStore();
  const router = useRouter();
  const [addresses, setAddresses] = React.useState(initialAddresses);
  const [addressId, setAddressId] = React.useState<string | null>(initialAddresses.find((a) => a.isDefault)?.id ?? initialAddresses[0]?.id ?? null);
  const [adding, setAdding] = React.useState(initialAddresses.length === 0);
  const [methodId, setMethodId] = React.useState<string | null>(null);
  const [note, setNote] = React.useState("");
  const [whatsappOptIn, setWhatsappOptIn] = React.useState(false);
  const [quote, setQuote] = React.useState<Quote | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [placing, setPlacing] = React.useState(false);

  const load = React.useCallback(
    async (aId: string | null, mId: string | null) => {
      setLoading(true);
      const r = await actions.quote(site, { addressId: aId, deliveryMethodId: mId });
      setLoading(false);
      if (r.ok) {
        setQuote(r.data);
        // Drop a chosen method that's no longer available for this address.
        if (mId && !r.data.options.find((o) => o.id === mId && o.available)) setMethodId(null);
      } else {
        toast.error(r.error);
        if (mId) {
          setMethodId(null);
          const again = await actions.quote(site, { addressId: aId, deliveryMethodId: null });
          if (again.ok) setQuote(again.data);
        }
      }
    },
    [actions, site],
  );

  React.useEffect(() => {
    void load(addressId, methodId);
  }, [addressId, methodId, load]);

  if (cart && cart.items.length === 0 && !placing)
    return (
      <div className="flex flex-col items-center gap-4 py-24 text-center">
        <h1 className="sf-h text-2xl">Your cart is empty</h1>
        <Link href={href("/shop")} className="sf-btn">Continue shopping</Link>
      </div>
    );

  const method = quote?.options.find((o) => o.id === methodId);
  const canPlace = !!quote && !!method && method.available && quote.issues.length === 0 && (method.type === "PICKUP" || !!addressId) && paymentsReady && !quote.pricing.couponError;

  const place = async () => {
    if (!methodId) return;
    setPlacing(true);
    const r = await actions.placeOrder(site, { addressId: method?.type === "DELIVERY" ? addressId : null, deliveryMethodId: methodId, note, whatsappOptIn: whatsappUpdates && method?.type === "DELIVERY" && whatsappOptIn });
    if (!r.ok) {
      setPlacing(false);
      toast.error(r.error);
      void load(addressId, methodId);
      return;
    }
    // Hand off to the payment page. The order is confirmed only after the server verifies payment.
    if (r.data.authorizationUrl.startsWith("/")) router.push(r.data.authorizationUrl);
    else window.location.assign(r.data.authorizationUrl);
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_400px]">
      <div className="flex flex-col gap-8">
        <div>
          <h1 className="sf-h text-3xl">Checkout</h1>
          <p className="sf-muted mt-1 text-sm">Signed in as {customer?.email}</p>
        </div>

        {!paymentsReady && (
          <div className="border p-4 text-sm sf-border sf-radius" style={{ background: "color-mix(in oklab, var(--s-accent) 10%, var(--s-surface))" }}>
            This store isn&apos;t accepting online payments yet. Please contact the store to complete your order.
          </div>
        )}

        <section>
          <h2 className="sf-h mb-4 text-xl">1. Delivery method</h2>
          {!quote ? (
            <div className="sf-muted flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Loading options…</div>
          ) : quote.options.length === 0 ? (
            <p className="sf-muted text-sm">This store hasn&apos;t set up delivery yet. Please contact the store.</p>
          ) : (
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Delivery method">
              {quote.options.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={methodId === o.id}
                  disabled={!o.available && o.type === "PICKUP"}
                  onClick={() => setMethodId(o.id)}
                  className={cn("flex items-start gap-3 border p-4 text-left sf-border sf-radius", methodId === o.id && "ring-2")}
                  style={methodId === o.id ? { borderColor: "var(--s-text)", ["--tw-ring-color" as string]: "var(--s-text)" } : undefined}
                >
                  {o.type === "PICKUP" ? <Store className="mt-0.5 size-5 shrink-0" /> : <Truck className="mt-0.5 size-5 shrink-0" />}
                  <span className="flex-1">
                    <span className="flex justify-between gap-3 font-medium">
                      {o.name}
                      <span className="tabular">{o.feeMinor == null ? "—" : o.feeMinor === 0 ? "Free" : formatMoney(o.feeMinor, currency)}</span>
                    </span>
                    <span className="sf-muted block text-sm">
                      {o.available ? [o.description, o.etaLabel, o.pickupAddress].filter(Boolean).join(" · ") : o.reason}
                    </span>
                  </span>
                  {methodId === o.id && <Check className="mt-0.5 size-5 shrink-0" />}
                </button>
              ))}
            </div>
          )}
        </section>

        {method?.type !== "PICKUP" && (
          <section>
            <h2 className="sf-h mb-4 text-xl">2. Delivery address</h2>
            {addresses.length > 0 && !adding && (
              <div className="flex flex-col gap-2" role="radiogroup" aria-label="Delivery address">
                {addresses.map((a) => (
                  <button key={a.id} type="button" role="radio" aria-checked={addressId === a.id} onClick={() => setAddressId(a.id)} className={cn("flex items-start gap-3 border p-4 text-left sf-border sf-radius", addressId === a.id && "ring-2")} style={addressId === a.id ? { borderColor: "var(--s-text)", ["--tw-ring-color" as string]: "var(--s-text)" } : undefined}>
                    <MapPin className="mt-0.5 size-5 shrink-0" />
                    <span className="flex-1 text-sm">
                      <span className="block font-medium">
                        {a.recipient} {a.label && <span className="sf-muted font-normal">· {a.label}</span>}
                      </span>
                      <span className="sf-muted block">
                        {a.line1}
                        {a.line2 ? `, ${a.line2}` : ""}, {[a.area, a.city, a.state].filter(Boolean).join(", ")} · {a.phone}
                      </span>
                    </span>
                    {addressId === a.id && <Check className="mt-0.5 size-5 shrink-0" />}
                  </button>
                ))}
                <button type="button" onClick={() => setAdding(true)} className="mt-1 inline-flex items-center gap-1.5 self-start text-sm font-medium underline underline-offset-4">
                  <Plus className="size-4" /> Add a new address
                </button>
              </div>
            )}
            {adding && (
              <div className="border p-5 sf-border sf-radius sf-surface">
                <AddressForm
                  defaultName={customer?.name}
                  onSaved={(id) => {
                    setAdding(false);
                    setAddressId(id);
                    router.refresh();
                  }}
                  onCancel={addresses.length ? () => setAdding(false) : undefined}
                />
              </div>
            )}
          </section>
        )}

        <section>
          <label className="flex flex-col gap-1.5">
            <span className="sf-label">Note for the store (optional)</span>
            <textarea className="sf-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Anything the store should know about your order" />
          </label>
        </section>

        {whatsappUpdates && method?.type === "DELIVERY" && (
          <section>
            {/* Explicit, unticked-by-default consent: WhatsApp requires opt-in before a business messages someone. */}
            <label className="flex cursor-pointer items-start gap-3 border p-4 sf-border sf-radius">
              <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[var(--s-primary)]" checked={whatsappOptIn} onChange={(e) => setWhatsappOptIn(e.target.checked)} />
              <span className="text-sm">
                <span className="flex items-center gap-1.5 font-medium">
                  <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden>
                    <path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z" />
                    <path fill="#fff" d="M17.3 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1l-.9 1.1c-.2.2-.3.2-.6.1a8.1 8.1 0 0 1-4-3.5c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6a1.1 1.1 0 0 0-.8.4 3.4 3.4 0 0 0-1 2.5 5.9 5.9 0 0 0 1.2 3.1 13.5 13.5 0 0 0 5.2 4.6c1.9.8 2.7.9 3.6.8a3.1 3.1 0 0 0 2-1.4 2.5 2.5 0 0 0 .2-1.4c-.1-.1-.3-.2-.6-.3Z" />
                  </svg>
                  Send me order updates on WhatsApp
                </span>
                <span className="sf-muted mt-0.5 block text-xs">To the phone number on your delivery address: payment confirmed, out for delivery and delivered. Reply STOP any time to opt out.</span>
              </span>
            </label>
          </section>
        )}
      </div>

      <aside className="h-fit border p-6 sf-border sf-radius sf-surface lg:sticky lg:top-24">
        <h2 className="sf-h mb-4 text-xl">Your order</h2>
        <ul className="flex max-h-72 flex-col gap-3 overflow-y-auto">
          {cart?.items.map((it) => (
            <li key={it.variantId} className="flex items-center gap-3 text-sm">
              <span className="relative size-14 shrink-0 overflow-hidden sf-radius" style={{ background: "var(--s-bg)" }}>
                {it.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.image} alt="" className="size-full object-cover" />
                )}
                <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full text-[11px] font-bold" style={{ background: "var(--s-text)", color: "var(--s-bg)" }}>{it.quantity}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-1 font-medium">{it.productName}</span>
                {it.variantTitle && <span className="sf-muted block text-xs">{it.variantTitle}</span>}
              </span>
              <span className="tabular">{formatMoney(it.lineTotalMinor, currency)}</span>
            </li>
          ))}
        </ul>
        {quote && quote.issues.length > 0 && (
          <div className="mt-4 rounded-lg border p-3 text-sm text-red-600 sf-border">
            {quote.issues.map((i) => (
              <div key={i.variantId}>
                {i.name}: {i.issue}
              </div>
            ))}
            <Link href={href("/cart")} className="mt-1 inline-block font-medium underline">Update cart</Link>
          </div>
        )}
        <dl className="mt-5 flex flex-col gap-2 border-t pt-4 text-sm sf-border">
          <div className="flex justify-between"><dt className="sf-muted">Subtotal</dt><dd className="tabular">{formatMoney(quote?.pricing.subtotalMinor ?? cart?.subtotalMinor ?? 0, currency)}</dd></div>
          {!!quote?.pricing.discountMinor && (
            <div className="flex justify-between"><dt className="sf-muted">Discount{quote.pricing.couponApplied ? ` (${quote.pricing.couponApplied})` : ""}</dt><dd className="tabular">−{formatMoney(quote.pricing.discountMinor, currency)}</dd></div>
          )}
          <div className="flex justify-between"><dt className="sf-muted">Delivery</dt><dd className="tabular">{method ? (quote?.pricing.shippingMinor ? formatMoney(quote.pricing.shippingMinor, currency) : "Free") : "Choose a method"}</dd></div>
          {!!quote?.pricing.taxMinor && (
            <div className="flex justify-between"><dt className="sf-muted">Tax</dt><dd className="tabular">{formatMoney(quote.pricing.taxMinor, currency)}</dd></div>
          )}
          {quote?.pricing.couponError && <p className="text-xs text-red-600">{quote.pricing.couponError}</p>}
          <div className="mt-2 flex justify-between border-t pt-3 text-lg font-semibold sf-border">
            <dt>Total</dt>
            <dd className="tabular">{loading ? <Loader2 className="size-4 animate-spin" /> : formatMoney(quote?.pricing.totalMinor ?? 0, currency)}</dd>
          </div>
        </dl>
        <button className="sf-btn mt-5 w-full" disabled={!canPlace || placing || loading} onClick={place}>
          {placing ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
          {isDemo ? "Place demo order" : `Pay ${quote ? formatMoney(quote.pricing.totalMinor, currency) : ""}`}
        </button>
        <p className="sf-muted mt-3 text-center text-xs">
          {isDemo ? "Demo mode: no real payment is taken." : "You'll pay securely with Paystack. Items are held for 30 minutes while you pay."}
        </p>
      </aside>
    </div>
  );
}
