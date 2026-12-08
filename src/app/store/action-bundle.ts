import type { StoreActions } from "@/components/storefront/provider";
import * as A from "./actions";

/** Production storefront actions (real database + the vendor's own Paystack). */
export const storeActions: StoreActions = {
  cart: A.cartAction,
  addToCart: A.addToCartAction,
  setQuantity: A.setQuantityAction,
  coupon: A.couponAction,
  register: A.registerAction,
  login: A.loginAction,
  logout: A.logoutAction,
  requestReset: A.requestResetAction,
  resetPassword: A.resetPasswordAction,
  saveAddress: A.saveAddressAction,
  deleteAddress: A.deleteAddressAction,
  wishlist: A.wishlistAction,
  quote: A.quoteAction,
  placeOrder: A.placeOrderAction,
  retryPayment: A.retryPaymentAction,
  newsletter: A.newsletterAction,
  reviewStatus: A.reviewStatusAction,
  submitReview: A.submitReviewAction,
  reviews: A.reviewsAction,
};
