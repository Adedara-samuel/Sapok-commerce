import { redirect } from "next/navigation";
import { CheckoutView } from "@/components/storefront/checkout-view";
import { demoStore } from "../context";

export const metadata = { title: "Checkout" };

export default async function DemoCheckoutPage() {
  const { s } = await demoStore("/checkout");
  if (!s.shopperSignedIn) redirect("/demo/store/account/login?next=/checkout");
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <CheckoutView addresses={s.addresses} />
    </div>
  );
}
