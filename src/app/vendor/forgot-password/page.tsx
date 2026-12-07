import type { Metadata } from "next";
import Link from "next/link";
import { AuthLayout, RequestResetForm } from "@/components/app/auth-forms";
import { vendorRequestResetAction } from "../actions";

export const metadata: Metadata = { title: "Reset password · SAPOK COMMERCE", robots: { index: false } };

export default function VendorForgotPasswordPage() {
  return (
    <AuthLayout
      title="Reset your password"
      description="Enter the email you use to sign in and we'll send you a reset link."
      footer={<Link href="/vendor/login" className="font-medium text-brand hover:underline">Back to sign in</Link>}
    >
      <RequestResetForm action={vendorRequestResetAction} />
    </AuthLayout>
  );
}
