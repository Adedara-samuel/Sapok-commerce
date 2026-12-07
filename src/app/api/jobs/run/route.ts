import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { safeEqual } from "@/server/crypto";
import { JOBS, runJobs, type JobName } from "@/server/jobs/run";

/**
 * Background jobs for an external scheduler (cron, uptime pinger, etc.):
 *   POST /api/jobs/run            Authorization: Bearer <JOBS_SECRET>
 *   POST /api/jobs/run?only=orders.expire-unpaid,licenses.expire
 * Recommended: every 5 minutes. Jobs are idempotent.
 */
export async function POST(req: Request) {
  const secret = env().JOBS_SECRET;
  if (!secret) return NextResponse.json({ ok: false, error: { code: "INTEGRATION_NOT_CONFIGURED", message: "JOBS_SECRET is not set" } }, { status: 503 });
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token || !safeEqual(token, secret)) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Invalid job token" } }, { status: 401 });
  const only = new URL(req.url).searchParams.get("only")?.split(",").filter((n): n is JobName => n in JOBS);
  const results = await runJobs(only);
  return NextResponse.json({ ok: true, data: results });
}
