import { redirect } from "next/navigation";
import { AuthForms } from "@/components/storefront/account-forms";
import { StoreAuthLayout } from "@/components/storefront/auth-layout";
import { DEMO_IDENTITIES, DEMO_PASSWORD } from "@/server/demo/fixtures";
import { demoStore } from "../../context";

export const metadata = { title: "Sign in" };

export default async function DemoLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const { s, ctx } = await demoStore("/account/login");
  const next = sp.next && /^\/(?!\/)[a-zA-Z0-9\-_/]*$/.test(sp.next) ? sp.next : "/account";
  if (s.shopperSignedIn) redirect(`/demo/store${next}`);
  return (
    <StoreAuthLayout theme={ctx.theme} storeName={ctx.store.name} title="Welcome back" subtitle="Sign in to your SAPOK FASHION account.">
      <div className="mb-6 rounded-lg bg-amber-100 px-4 py-3 text-sm text-amber-900">
        Demo shopper: <strong>{DEMO_IDENTITIES.customer.email}</strong>
        <br />
        Password: <strong>{DEMO_PASSWORD}</strong>
      </div>
      <AuthForms next={next} />
    </StoreAuthLayout>
  );
}
