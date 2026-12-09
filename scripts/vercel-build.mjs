// Vercel build: apply pending database migrations, then build the app.
//
// Migrations run over the DIRECT (non-pooled) connection: Neon's Vercel
// integration provides it as DATABASE_URL_UNPOOLED (DIRECT_DATABASE_URL also
// works). Preview deployments get their own Neon branch, so previews migrate
// their branch, never production. Set SKIP_DB_MIGRATE=1 to skip.
import { spawnSync } from "node:child_process";

function run(cmd, args, env = process.env) {
  console.log(`\n$ ${cmd} ${args.join(" ")}`);
  const r = spawnSync(cmd, args, { stdio: "inherit", env, shell: process.platform === "win32" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const direct = process.env.DATABASE_URL_UNPOOLED || process.env.DIRECT_DATABASE_URL;
if (process.env.SKIP_DB_MIGRATE === "1") {
  console.log("SKIP_DB_MIGRATE=1: not applying migrations.");
} else if (direct) {
  run("pnpm", ["exec", "prisma", "migrate", "deploy"], { ...process.env, DATABASE_URL: direct });
} else {
  console.log("No DATABASE_URL_UNPOOLED / DIRECT_DATABASE_URL: skipping migrations (apply them with `pnpm db:deploy`).");
}

run("pnpm", ["exec", "next", "build"]);
