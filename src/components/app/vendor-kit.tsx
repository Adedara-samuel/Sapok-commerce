"use client";

import * as React from "react";
import type * as RealActions from "@/app/vendor/actions";

/**
 * The vendor dashboard's interactive parts get their server actions and base
 * path from here instead of importing them. The real dashboard provides the
 * real actions under /vendor; the live demo provides sandbox actions (same
 * names and shapes) under /demo/vendor. One set of screens serves both, so the
 * demo always shows exactly what a vendor gets.
 */
type A = typeof RealActions;
export type VendorActions = Pick<
  A,
  | "saveProductAction"
  | "bulkProductsAction"
  | "importProductsAction"
  | "signUploadAction"
  | "saveCategoryAction"
  | "deleteCategoryAction"
  | "saveBrandAction"
  | "deleteBrandAction"
  | "saveCollectionAction"
  | "deleteCollectionAction"
  | "adjustStockAction"
  | "transitionOrderAction"
  | "refundOrderAction"
  | "setCustomerBlockedAction"
  | "setCustomerNoteAction"
  | "setReviewStatusAction"
  | "replyToReviewAction"
  | "saveZoneAction"
  | "deleteZoneAction"
  | "saveMethodAction"
  | "deleteMethodAction"
  | "saveRiderAction"
  | "saveCouponAction"
  | "deleteCouponAction"
  | "inviteStaffAction"
  | "updateStaffAction"
  | "removeStaffAction"
  | "saveRoleAction"
  | "saveStoreSettingsAction"
  | "savePoliciesAction"
  | "setStoreOnlineAction"
  | "savePaymentConfigAction"
  | "applyTemplateAction"
  | "saveDraftAction"
  | "publishDraftAction"
  | "discardDraftAction"
  | "restoreVersionAction"
  | "startCheckoutAction"
  | "openTicketAction"
  | "replyTicketAction"
  | "closeTicketAction"
  | "setWhatsappUpdatesAction"
>;

export type VendorKit = { actions: VendorActions; base: string; demo: boolean };

const Ctx = React.createContext<VendorKit | null>(null);

export function VendorKitProvider({ kit, children }: { kit: VendorKit; children: React.ReactNode }) {
  return <Ctx.Provider value={kit}>{children}</Ctx.Provider>;
}

export function useVendorKit(): VendorKit {
  const kit = React.useContext(Ctx);
  if (!kit) throw new Error("useVendorKit must be used inside the vendor dashboard");
  return kit;
}

/** Shorthand: the actions only. */
export const useVendorActions = () => useVendorKit().actions;
