import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { safeEqual } from "@/server/crypto";
import { logEvent } from "@/server/log";
import { JOBS, runJobs, type JobName } from "@/server/jobs/run";

/**
 * Background jobs (idempotent; recommended every 5 minutes).
 *   GET  /api/jobs/run   Vercel Cron: sends Authorization: Bearer <CRON_SECRET>
 *   POST /api/jobs/run   Any other scheduler: Authorization: Bearer <JOBS_SECRET or CRON_SECRET>
 *   ?only=orders.expire-unpaid,licenses.expire   run a subset
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handle(req: Request) {
  const secrets = [env().CRON_SECRET, env().JOBS_SECRET].filter(Boolean);
  if (!secrets.length) return NextResponse.json({ ok: false, error: { code: "INTEGRATION_NOT_CONFIGURED", message: "Set CRON_SECRET (or JOBS_SECRET)" } }, { status: 503 });
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token || !secrets.some((s) => safeEqual(token, s))) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Invalid job token" } }, { status: 401 });
  const only = new URL(req.url).searchParams.get("only")?.split(",").filter((n): n is JobName => n in JOBS);
  const started = Date.now();
  const results = await runJobs(only);
  logEvent("info", "jobs.run", { ms: Date.now() - started, jobs: Object.keys(results as object) });
  return NextResponse.json({ ok: true, data: results });
}

export const GET = handle;
export const POST = handle;
