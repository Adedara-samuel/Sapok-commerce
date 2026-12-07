import { NextResponse } from "next/server";
import { allowedReturnBases, googleAuthUrl } from "@/server/auth/google";
import { env } from "@/server/env";

/** GET /api/auth/google/start?site=<store>&from=<storefront base>&next=<path> → redirect to Google. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const site = (sp.get("site") ?? "").slice(0, 253);
  try {
    const url = await googleAuthUrl({ site, next: sp.get("next") ?? "/account", from: sp.get("from") ?? "" });
    return NextResponse.redirect(url);
  } catch (e) {
    // Bounce back only to one of THIS store's own addresses (never an arbitrary URL).
    const bases = site ? await allowedReturnBases(site).catch(() => [] as string[]) : [];
    const from = sp.get("from") ?? "";
    const base = bases.includes(from) ? from : bases[0];
    const msg = encodeURIComponent((e as Error).message || "Google sign-in is unavailable");
    return NextResponse.redirect(base ? `${base}/account/login?error=${msg}` : `${env().APP_URL}/`);
  }
}
