/**
 * Run background jobs from the command line (e.g. a system cron):
 *   pnpm jobs:run
 * It calls the app's own job endpoint so jobs run with the same code and config
 * as the server. Requires APP_URL and JOBS_SECRET (the npm script loads .env).
 */

async function main() {
  const url = process.env.APP_URL ?? "http://localhost:3000";
  const secret = process.env.JOBS_SECRET;
  if (!secret) throw new Error("JOBS_SECRET is not set");
  const only = process.argv.slice(2).join(",");
  const res = await fetch(`${url}/api/jobs/run${only ? `?only=${encodeURIComponent(only)}` : ""}`, { method: "POST", headers: { Authorization: `Bearer ${secret}` } });
  const body = await res.json();
  console.log(JSON.stringify(body, null, 2));
  if (!res.ok) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
