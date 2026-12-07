import { CartPage } from "@/components/storefront/cart-page";

export const metadata = { title: "Cart", robots: { index: false } };

export default function StoreCartPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <CartPage />
    </div>
  );
}
