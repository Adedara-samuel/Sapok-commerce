import { NextResponse } from "next/server";
import { completeGoogleCallback } from "@/server/auth/google";

/** Google redirects here (the single registered redirect URI for every store). */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const { url } = await completeGoogleCallback({ code: sp.get("code"), state: sp.get("state"), error: sp.get("error") });
  return NextResponse.redirect(url);
}
