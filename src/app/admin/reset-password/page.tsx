import type { Metadata } from "next";
import Link from "next/link";
import { AuthLayout, SetPasswordForm } from "@/components/app/auth-forms";
import { Notice } from "@/components/ui/primitives";
import { peekToken } from "@/server/auth/tokens";
import { adminResetPasswordAction } from "../actions";

export const metadata: Metadata = { title: "Choose a new password · SAPOK Admin", robots: { index: false } };

export default async function AdminResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const row = token ? await peekToken(token, "PASSWORD_RESET") : null;
  const valid = row?.realm === "PLATFORM";
  return (
    <AuthLayout
      title="Choose a new password"
      suffix="Admin"
      footer={<Link href="/admin/login" className="font-medium text-brand hover:underline">Back to sign in</Link>}
    >
      {valid ? (
        <SetPasswordForm action={adminResetPasswordAction} token={token} redirectTo="/admin/login?reset=1" submitLabel="Update password" />
      ) : (
        <Notice tone="danger" title="This link is invalid or has expired">
          Reset links work once and expire after 1 hour. <Link href="/admin/forgot-password">Request a new link</Link>.
        </Notice>
      )}
    </AuthLayout>
  );
}
