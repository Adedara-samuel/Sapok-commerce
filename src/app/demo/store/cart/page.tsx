import { CartPage } from "@/components/storefront/cart-page";

export const metadata = { title: "Cart" };

export default function DemoCartPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <CartPage />
    </div>
  );
}
