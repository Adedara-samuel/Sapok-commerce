import type { Metadata } from "next";
import Link from "next/link";
import { AuthLayout, RequestResetForm } from "@/components/app/auth-forms";
import { adminRequestResetAction } from "../actions";

export const metadata: Metadata = { title: "Reset password · SAPOK Admin", robots: { index: false } };

export default function AdminForgotPasswordPage() {
  return (
    <AuthLayout
      title="Reset your password"
      description="Enter your staff email and we'll send you a secure reset link."
      suffix="Admin"
      footer={<Link href="/admin/login" className="font-medium text-brand hover:underline">Back to sign in</Link>}
    >
      <RequestResetForm action={adminRequestResetAction} />
    </AuthLayout>
  );
}
