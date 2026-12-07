import type { Metadata } from "next";
import Link from "next/link";
import { AuthLayout, SetPasswordForm } from "@/components/app/auth-forms";
import { Notice } from "@/components/ui/primitives";
import { peekToken } from "@/server/auth/tokens";
import { vendorResetPasswordAction } from "../actions";

export const metadata: Metadata = { title: "Choose a new password · SAPOK COMMERCE", robots: { index: false } };

export default async function VendorResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const row = token ? await peekToken(token, "PASSWORD_RESET") : null;
  return (
    <AuthLayout title="Choose a new password" footer={<Link href="/vendor/login" className="font-medium text-brand hover:underline">Back to sign in</Link>}>
      {row?.realm === "VENDOR" ? (
        <SetPasswordForm action={vendorResetPasswordAction} token={token} redirectTo="/vendor/login?reset=1" submitLabel="Update password" />
      ) : (
        <Notice tone="danger" title="This link is invalid or has expired">
          Reset links work once and expire after 1 hour. <Link href="/vendor/forgot-password">Request a new link</Link>.
        </Notice>
      )}
    </AuthLayout>
  );
}
