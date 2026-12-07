import { NextResponse } from "next/server";
import { googleAuthUrl } from "@/server/auth/google";
import { env } from "@/server/env";

/** GET /api/auth/google/start?site=<store>&from=<storefront base>&next=<path> → redirect to Google. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  try {
    const url = await googleAuthUrl({ site: sp.get("site") ?? "", next: sp.get("next") ?? "/account", from: sp.get("from") ?? "" });
    return NextResponse.redirect(url);
  } catch (e) {
    const from = sp.get("from");
    const msg = encodeURIComponent((e as Error).message || "Google sign-in is unavailable");
    // Only bounce back to an http(s) storefront address; otherwise go home.
    const target = from && /^https?:\/\/[^\s]+$/.test(from) ? `${from}/account/login?error=${msg}` : `${env().APP_URL}/`;
    return NextResponse.redirect(target);
  }
}
