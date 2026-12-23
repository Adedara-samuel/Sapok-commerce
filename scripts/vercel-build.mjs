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

// Always regenerate the Prisma client from the current schema first. Vercel restores a
// cached node_modules, and the install step can skip `postinstall`, which would leave a
// client generated from an older schema (new columns/models then fail type checking).
run("pnpm", ["exec", "prisma", "generate"]);

const direct = process.env.DATABASE_URL_UNPOOLED || process.env.DIRECT_DATABASE_URL;
if (process.env.SKIP_DB_MIGRATE === "1") {
  console.log("SKIP_DB_MIGRATE=1: not applying migrations.");
} else if (direct) {
  run("pnpm", ["exec", "prisma", "migrate", "deploy"], { ...process.env, DATABASE_URL: direct });
  // Store addresses follow ROOT_DOMAIN: stores saved under an earlier domain are moved to it.
  run("node", ["scripts/sync-store-hosts.mjs"], { ...process.env, DATABASE_URL: direct });
  // First-deploy convenience: RUN_SEED=1 creates plans, settings and the Super Admin.
  // The seed never overwrites existing rows or an existing admin, so re-runs are harmless.
  // A password must be supplied so none is ever printed into build logs.
  if (process.env.RUN_SEED === "1") {
    if (!process.env.SEED_SUPER_ADMIN_PASSWORD) {
      console.error("RUN_SEED=1 needs SEED_SUPER_ADMIN_PASSWORD (so no generated password is printed in build logs).");
      process.exit(1);
    }
    run("pnpm", ["exec", "tsx", "prisma/seed.ts"], { ...process.env, DATABASE_URL: direct });
  }
} else {
  console.log("No DATABASE_URL_UNPOOLED / DIRECT_DATABASE_URL: skipping migrations (apply them with `pnpm db:deploy`).");
}

run("pnpm", ["exec", "next", "build"]);
