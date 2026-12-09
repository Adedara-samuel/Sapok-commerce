/** Per-store and data-driven: rendered on request, never at build time. */
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { completeGoogleHandoff } from "@/server/auth/google";
import { storefrontUrl } from "@/server/storefront/site";

/** Store-host landing for Google sign-in: exchanges the one-time token for this store's session. */
export async function GET(req: Request, { params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  const sp = new URL(req.url).searchParams;
  const next = sp.get("next") ?? "/account";
  const safeNext = /^\/[a-zA-Z0-9\-_/]*$/.test(next) && !next.startsWith("//") ? next : "/account";
  try {
    await completeGoogleHandoff(site, String(sp.get("token") ?? "").slice(0, 200));
    return NextResponse.redirect(await storefrontUrl(site, safeNext));
  } catch (e) {
    return NextResponse.redirect(await storefrontUrl(site, `/account/login?error=${encodeURIComponent((e as Error).message || "Sign-in failed")}`));
  }
}
