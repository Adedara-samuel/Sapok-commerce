import { notFound, redirect } from "next/navigation";
import { loadStore } from "@/server/storefront/context";
import { listAddresses } from "@/server/storefront/account";
import { CheckoutView } from "@/components/storefront/checkout-view";
import { sfHref } from "@/components/storefront/theme-vars";

export const metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  const load = await loadStore(site);
  if (load.kind !== "ok") notFound();
  const { ctx } = load;
  if (!ctx.customer) redirect(sfHref(ctx.basePath, "/account/login?next=/checkout", ctx.isDraft));
  const addresses = await listAddresses(ctx.customer.id);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <CheckoutView addresses={addresses} />
    </div>
  );
}
