import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getVendorContext } from "@/server/auth/vendor";
import { AuthLayout, LoginForm } from "@/components/app/auth-forms";
import { Notice } from "@/components/ui/primitives";
import { vendorLoginAction } from "../actions";

export const metadata: Metadata = { title: "Vendor sign in · SAPOK COMMERCE", robots: { index: false } };

export default async function VendorLoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  if (await getVendorContext()) redirect("/vendor");
  const { reset } = await searchParams;
  return (
    <AuthLayout
      title="Sign in to your store"
      description="Manage products, orders and your storefront."
      footer={<>Don&apos;t have a store yet? SAPOK TECH sets up stores for businesses. Contact your SAPOK account manager.</>}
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
