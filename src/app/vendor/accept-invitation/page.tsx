import type { Metadata } from "next";
import Link from "next/link";
import { AuthLayout, SetPasswordForm } from "@/components/app/auth-forms";
import { Notice } from "@/components/ui/primitives";
import { describeVendorInvitation } from "@/server/auth/accounts";
import { acceptInvitationAction } from "../actions";

export const metadata: Metadata = { title: "Activate your account · SAPOK COMMERCE", robots: { index: false } };

export default async function AcceptInvitationPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const invite = token ? await describeVendorInvitation(token) : null;
  if (!invite)
    return (
      <AuthLayout title="Invitation unavailable" footer={<Link href="/vendor/login" className="font-medium text-brand hover:underline">Go to sign in</Link>}>
        <Notice tone="danger" title="This invitation link is invalid, already used or expired">
          Invitations expire after 72 hours. Ask {""}
          the store owner or SAPOK support to send a new one.
        </Notice>
      </AuthLayout>
    );
  return (
    <AuthLayout
      title={invite.isOwner ? `Welcome to ${invite.storeName}` : `Join ${invite.storeName}`}
      description={
        <>
          {invite.isOwner ? "Set a password to activate your store account." : `You've been invited as ${invite.roleName}.`} You&apos;ll sign in as <span className="font-medium text-ink">{invite.email}</span>.
        </>
      }
    >
      <SetPasswordForm action={acceptInvitationAction} token={token} redirectTo="/vendor" submitLabel="Activate account" askName defaultName={invite.name} />
    </AuthLayout>
  );
}
