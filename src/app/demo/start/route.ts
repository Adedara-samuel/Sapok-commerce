import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { currentDemoPass } from "@/server/marketing/demo-pass";
import { startDemoSession } from "@/server/demo/state";

/** Creates the visitor's isolated demo session (cookies can only be set here, not in pages). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = url.searchParams.get("next") ?? "/demo";
  const safe = /^\/demo(\/[a-zA-Z0-9\-_/]*)?(\?[a-zA-Z0-9\-_=&%.]*)?$/.test(next) ? next : "/demo";
  // Redirect on the same host the visitor is using (app host or dedicated demo host) so the cookie applies.
  if (env().DEMO_ENABLED !== "true") return NextResponse.redirect(new URL("/", url.origin));
  const pass = await currentDemoPass();
  if (!pass.active) return NextResponse.redirect(new URL("/demo", url.origin));
  await startDemoSession();
  return NextResponse.redirect(new URL(safe, url.origin));
}
