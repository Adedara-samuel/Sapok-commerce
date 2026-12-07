import Link from "next/link";
import { openStore } from "@/server/storefront/page-helpers";
import { peekToken } from "@/server/auth/tokens";
import { ResetForm } from "@/components/storefront/account-forms";

export const metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPage({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ token?: string }> }) {
  const { site } = await params;
  const { token = "" } = await searchParams;
  const { href, tenantId } = await openStore(site);
  const row = token ? await peekToken(token, "PASSWORD_RESET") : null;
  const valid = row?.realm === "CUSTOMER" && row.tenantId === tenantId;
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <h1 className="sf-h mb-8 text-center text-3xl">Choose a new password</h1>
      {valid ? (
        <ResetForm token={token} />
      ) : (
        <div className="text-center">
          <p className="sf-muted">This link is invalid or has expired. Reset links work once and expire after 1 hour.</p>
          <Link href={href("/account/forgot-password")} className="sf-btn mt-6">Request a new link</Link>
        </div>
      )}
    </div>
  );
}
