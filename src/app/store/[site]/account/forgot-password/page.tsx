import Link from "next/link";
import { openStore } from "@/server/storefront/page-helpers";
import { ForgotForm } from "@/components/storefront/account-forms";

export const metadata = { title: "Reset password", robots: { index: false } };

export default async function ForgotPage({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  const { href } = await openStore(site);
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <h1 className="sf-h text-center text-3xl">Reset your password</h1>
      <p className="sf-muted mb-8 mt-2 text-center text-sm">Enter your email and we&apos;ll send you a reset link.</p>
      <ForgotForm />
      <p className="mt-6 text-center text-sm">
        <Link href={href("/account/login")} className="underline underline-offset-4">Back to sign in</Link>
      </p>
    </div>
  );
}
