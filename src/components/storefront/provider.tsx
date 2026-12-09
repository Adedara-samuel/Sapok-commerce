"use client";

import * as React from "react";
import { toast } from "sonner";
import type { CartView } from "@/lib/storefront/types";
import type * as Actions from "@/app/store/actions";
import { sfHref } from "./theme-vars";

/**
 * The storefront UI talks to its backend only through this action bundle.
 * Production passes the real Server Actions; the demo passes in-memory ones
 * with identical signatures, so every component works in both.
 */
export type StoreActions = {
  cart: typeof Actions.cartAction;
  addToCart: typeof Actions.addToCartAction;
  setQuantity: typeof Actions.setQuantityAction;
  coupon: typeof Actions.couponAction;
  register: typeof Actions.registerAction;
  login: typeof Actions.loginAction;
  logout: typeof Actions.logoutAction;
  requestReset: typeof Actions.requestResetAction;
  resetPassword: typeof Actions.resetPasswordAction;
  saveAddress: typeof Actions.saveAddressAction;
  deleteAddress: typeof Actions.deleteAddressAction;
  wishlist: typeof Actions.wishlistAction;
  quote: typeof Actions.quoteAction;
  placeOrder: typeof Actions.placeOrderAction;
  retryPayment: typeof Actions.retryPaymentAction;
  newsletter: typeof Actions.newsletterAction;
  reviewStatus: typeof Actions.reviewStatusAction;
  submitReview: typeof Actions.submitReviewAction;
  reviews: typeof Actions.reviewsAction;
};

type Ctx = {
  site: string;
  basePath: string;
  isDraft: boolean;
  isDemo: boolean;
  currency: string;
  storeName: string;
  customer: { id: string; name: string; email: string } | null;
  paymentsReady: boolean;
  /** The store sends WhatsApp order updates (offer the opt-in at checkout) */
  whatsappUpdates: boolean;
  /** "Continue with Google" start URL (without ?next); null when Google sign-in isn't available */
  googleStartUrl: string | null;
  /** Demo only: show a simulated Google sign-in that never contacts Google */
  googleDemo: boolean;
  actions: StoreActions;
  href: (path: string) => string;
  cart: CartView | null;
  setCart: (c: CartView) => void;
  cartOpen: boolean;
  setCartOpen: (o: boolean) => void;
  addToCart: (variantId: string, quantity: number, opts?: { openDrawer?: boolean }) => Promise<boolean>;
  refreshCart: () => Promise<void>;
};

const StoreCtx = React.createContext<Ctx | null>(null);

export function useStore() {
  const c = React.useContext(StoreCtx);
  if (!c) throw new Error("useStore must be used inside <StoreProvider>");
  return c;
}

export function StoreProvider({
  site,
  basePath,
  isDraft = false,
  isDemo = false,
  currency,
  storeName,
  customer,
  paymentsReady,
  googleStartUrl = null,
  googleDemo = false,
  whatsappUpdates = false,
  actions,
  children,
}: Omit<Ctx, "href" | "cart" | "setCart" | "cartOpen" | "setCartOpen" | "addToCart" | "refreshCart" | "isDraft" | "isDemo" | "googleStartUrl" | "googleDemo" | "whatsappUpdates"> & { isDraft?: boolean; isDemo?: boolean; googleStartUrl?: string | null; googleDemo?: boolean; whatsappUpdates?: boolean; children: React.ReactNode }) {
  const [cart, setCart] = React.useState<CartView | null>(null);
  const [cartOpen, setCartOpen] = React.useState(false);

  const refreshCart = React.useCallback(async () => {
    const r = await actions.cart(site);
    if (r.ok) setCart(r.data);
  }, [actions, site]);

  React.useEffect(() => {
    void refreshCart();
  }, [refreshCart]);

  const addToCart = React.useCallback(
    async (variantId: string, quantity: number, opts: { openDrawer?: boolean } = {}) => {
      const r = await actions.addToCart(site, variantId, quantity);
      if (!r.ok) {
        toast.error(r.error);
        return false;
      }
      setCart(r.data);
      if (opts.openDrawer !== false) setCartOpen(true);
      else toast.success("Added to cart");
      return true;
    },
    [actions, site],
  );

  const value: Ctx = {
    site,
    basePath,
    isDraft,
    isDemo,
    currency,
    storeName,
    customer,
    paymentsReady,
    whatsappUpdates,
    // The demo never gets a real Google URL, only the simulated flow.
    googleStartUrl: isDemo ? null : googleStartUrl,
    googleDemo: isDemo && googleDemo,
    actions,
    href: (p) => sfHref(basePath, p, isDraft),
    cart,
    setCart,
    cartOpen,
    setCartOpen,
    addToCart,
    refreshCart,
  };
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}
