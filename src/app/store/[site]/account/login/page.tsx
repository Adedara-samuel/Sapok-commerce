import { redirect } from "next/navigation";
import { openStore } from "@/server/storefront/page-helpers";
import { AuthForms } from "@/components/storefront/account-forms";
import { StoreAuthLayout } from "@/components/storefront/auth-layout";

export const metadata = { title: "Sign in", robots: { index: false } };

export default async function StoreLoginPage({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ next?: string; tab?: string; error?: string }> }) {
  const { site } = await params;
  const sp = await searchParams;
  const { ctx, href } = await openStore(site);
  const next = sp.next && /^\/(?!\/)[a-zA-Z0-9\-_/]*$/.test(sp.next) ? sp.next : null;
  if (ctx.customer) redirect(href(next ?? "/account"));
  const checkout = next === "/checkout";
  return (
    <StoreAuthLayout
      theme={ctx.theme}
      storeName={ctx.store.name}
      title={checkout ? "Sign in to check out" : "Welcome back"}
      subtitle={checkout ? "Your cart is saved. Sign in or create an account to place your order." : `Sign in to your ${ctx.store.name} account.`}
    >
      <AuthForms next={next} initialTab={sp.tab === "register" ? "register" : "login"} initialError={sp.error ? sp.error.slice(0, 200) : null} />
    </StoreAuthLayout>
  );
}
