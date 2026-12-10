import { NextResponse } from "next/server";
import { redeemDemoLink } from "@/server/marketing/demo-pass";

/**
 * Private demo link from an admin-granted pass (paid by bank transfer etc.).
 * Puts the pass cookie in this browser, then opens the demo. Cookies can only
 * be set in route handlers, not pages.
 */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const url = new URL(req.url);
  const { token } = await params;
  const ok = await redeemDemoLink(token).catch(() => false); // rate-limited or invalid
  return NextResponse.redirect(new URL(ok ? "/demo" : "/demo?access=expired", url.origin));
}
