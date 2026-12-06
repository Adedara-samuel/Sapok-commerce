import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPlatformUser } from "@/server/auth/platform";
import { AuthLayout, LoginForm } from "@/components/app/auth-forms";
import { adminLoginAction } from "../actions";

export const metadata: Metadata = { title: "Sign in · SAPOK Admin", robots: { index: false } };

export default async function AdminLoginPage() {
  if (await getPlatformUser()) redirect("/admin");
  return (
    <AuthLayout title="SAPOK TECH staff sign in" description="Platform administration for SAPOK COMMERCE." suffix="Admin">
      <LoginForm action={adminLoginAction} redirectTo="/admin" forgotHref="/admin/forgot-password" />
    </AuthLayout>
  );
}
