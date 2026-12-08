/**
 * The demo must never touch production store data. This walks the real import
 * graph (static and dynamic imports, transitively) and fails if demo code can
 * reach the production database client.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../..");
const SRC = join(ROOT, "src");
const DB = join(SRC, "server", "db.ts");
/** The paid demo pass is real SAPOK billing and lives in the platform database (DemoPass table only). */
const PASS = join(SRC, "server", "marketing", "demo-pass.ts");

const IMPORT_RE = /(?:import|export)\s[^"'`]*?from\s*["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|import\s+["']([^"']+)["']/g;

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? filesUnder(p) : /\.(ts|tsx)$/.test(p) ? [p] : [];
  });
}

function resolveImport(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = resolve(dirname(from), spec);
  else return null; // package
  for (const cand of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(cand) && statSync(cand).isFile()) return cand;
  }
  throw new Error(`Unresolvable import "${spec}" in ${relative(ROOT, from)}`);
}

/** Returns the import chain to the first forbidden target, or null. */
function findPath(entry: string, opts: { stopAt?: string[] } = {}): string[] | null {
  const seen = new Set<string>();
  const stack: { file: string; path: string[] }[] = [{ file: entry, path: [entry] }];
  while (stack.length) {
    const { file, path } = stack.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const code = readFileSync(file, "utf8");
    for (const m of code.matchAll(IMPORT_RE)) {
      const spec = m[1] ?? m[2] ?? m[3];
      // `import type` / `export type` are erased at compile time and load nothing.
      if (/^(?:import|export)\s+type\s/.test(m[0])) continue;
      if (spec === "@prisma/client") return [...path, "@prisma/client"];
      const target = resolveImport(file, spec);
      if (!target) continue;
      if (target === DB) return [...path, target];
      if (opts.stopAt?.includes(target)) continue;
      stack.push({ file: target, path: [...path, target] });
    }
  }
  return null;
}

const pretty = (p: string[] | null) => p?.map((f) => relative(ROOT, f)).join(" → ");

describe("demo isolation", () => {
  const demoServer = filesUnder(join(SRC, "server", "demo"));
  const demoApp = filesUnder(join(SRC, "app", "demo"));

  it("finds the demo modules", () => {
    expect(demoServer.length).toBeGreaterThan(3);
    expect(demoApp.length).toBeGreaterThan(10);
  });

  it.each(demoServer.map((f) => [relative(ROOT, f), f]))("%s cannot reach the production database", (_n, file) => {
    expect(pretty(findPath(file))).toBeUndefined();
  });

  it.each(demoApp.map((f) => [relative(ROOT, f), f]))("%s reaches the database only through the demo pass", (_n, file) => {
    expect(pretty(findPath(file, { stopAt: [PASS] }))).toBeUndefined();
  });

  it("the demo pass only touches the DemoPass table directly", () => {
    const code = readFileSync(PASS, "utf8");
    const models = new Set([...code.matchAll(/\b(?:db|tx)\.(\w+)\./g)].map((m) => m[1]));
    expect([...models]).toEqual(["demoPass"]);
  });

  it("the demo never calls a real payment provider", () => {
    for (const f of [...demoServer, ...demoApp]) {
      const code = readFileSync(f, "utf8");
      expect(code, relative(ROOT, f)).not.toMatch(/api\.paystack\.co|PaystackGateway|storeGateway\(/);
    }
  });
});
