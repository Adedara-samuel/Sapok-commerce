import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getVendorContext } from "@/server/auth/vendor";
import { AuthLayout, LoginForm } from "@/components/app/auth-forms";
import { Notice } from "@/components/ui/primitives";
import { vendorLoginAction } from "../actions";

export const metadata: Metadata = { title: "Vendor sign in · Oja", robots: { index: false } };

export default async function VendorLoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  if (await getVendorContext()) redirect("/vendor");
  const { reset } = await searchParams;
  return (
    <AuthLayout
      title="Welcome back to your Oja"
      description="Sign in to manage your products, orders and storefront."
      footer={<>New to Oja? <a href="/book-demo" className="font-medium text-brand hover:underline">Book a free demo</a> and we&apos;ll set up your store.</>}
    >
      {reset && (
        <Notice tone="success" className="mb-4">
          Password updated. Sign in with your new password.
        </Notice>
      )}
      <LoginForm action={vendorLoginAction} redirectTo="/vendor" forgotHref="/vendor/forgot-password" />
    </AuthLayout>
  );
}
