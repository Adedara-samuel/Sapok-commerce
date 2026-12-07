import { redirect } from "next/navigation";
import { AuthForms } from "@/components/storefront/account-forms";
import { DEMO_IDENTITIES, DEMO_PASSWORD } from "@/server/demo/fixtures";
import { demoStore } from "../../context";

export const metadata = { title: "Sign in" };

export default async function DemoLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const { s } = await demoStore("/account/login");
  const next = sp.next && /^\/[a-zA-Z0-9\-_/]*$/.test(sp.next) ? sp.next : "/account";
  if (s.shopperSignedIn) redirect(`/demo/store${next}`);
  return (
    <div className="px-4 py-14">
      <div className="mx-auto mb-6 max-w-md rounded-lg bg-amber-100 px-4 py-3 text-center text-sm text-amber-900">
        Demo shopper: <strong>{DEMO_IDENTITIES.customer.email}</strong> · password <strong>{DEMO_PASSWORD}</strong>
      </div>
      <AuthForms next={next} />
    </div>
  );
}
