import { redirect } from "next/navigation";
import { openStore } from "@/server/storefront/page-helpers";
import { AuthForms } from "@/components/storefront/account-forms";

export const metadata = { title: "Sign in", robots: { index: false } };

export default async function StoreLoginPage({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ next?: string; tab?: string }> }) {
  const { site } = await params;
  const sp = await searchParams;
  const { ctx, href } = await openStore(site);
  if (ctx.customer) redirect(href(sp.next && /^\/[a-zA-Z0-9\-_/]*$/.test(sp.next) ? sp.next : "/account"));
  return (
    <div className="px-4 py-14">
      <div className="mx-auto mb-8 max-w-md text-center">
        <h1 className="sf-h text-3xl">{sp.next === "/checkout" ? "Sign in to check out" : "Welcome"}</h1>
        <p className="sf-muted mt-2 text-sm">{sp.next === "/checkout" ? "Your cart is saved. Sign in or create an account to place your order." : `Sign in to track orders and save your details at ${ctx.store.name}.`}</p>
      </div>
      <AuthForms next={sp.next ?? null} initialTab={sp.tab === "register" ? "register" : "login"} />
    </div>
  );
}
