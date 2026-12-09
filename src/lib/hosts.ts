/**
 * Pure hostname classification, shared by the edge proxy and server code.
 *
 *   app host(s)              → SAPOK COMMERCE app (marketing, /admin, /vendor, /demo)
 *   demo host                → isolated demo
 *   <label>.<ROOT_DOMAIN>    → vendor storefront by subdomain label
 *   anything else            → candidate custom domain (resolved against TenantDomain)
 */
export type HostKind =
  | { kind: "app" }
  | { kind: "demo" }
  | { kind: "subdomain"; label: string }
  | { kind: "custom"; hostname: string };

/**
 * Hosts Vercel assigns to this deployment (preview and production *.vercel.app
 * URLs). They serve the app, never a storefront, so previews work without
 * listing every generated URL in APP_HOSTS. Empty outside Vercel.
 */
export function platformHosts(e: Record<string, string | undefined> = process.env): string[] {
  return [e.VERCEL_URL, e.VERCEL_BRANCH_URL, e.VERCEL_PROJECT_PRODUCTION_URL].filter((h): h is string => Boolean(h));
}

export function normalizeHost(host: string | null | undefined) {
  return (host ?? "").trim().toLowerCase().replace(/\.$/, "");
}

export function classifyHost(
  rawHost: string,
  cfg: { rootDomain: string; appHosts: string[]; demoHost?: string },
): HostKind {
  const host = normalizeHost(rawHost);
  const root = normalizeHost(cfg.rootDomain);
  if (!host || cfg.appHosts.map(normalizeHost).includes(host) || host === root || host === `www.${root}`) return { kind: "app" };
  if (cfg.demoHost && host === normalizeHost(cfg.demoHost)) return { kind: "demo" };
  // 127.0.0.1 / bare IPs are treated as the app (health checks, local tools)
  if (/^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/.test(host)) return { kind: "app" };
  const suffix = `.${root}`;
  if (host.endsWith(suffix)) {
    const label = host.slice(0, -suffix.length);
    if (label && !label.includes(".")) return { kind: "subdomain", label };
    return { kind: "app" };
  }
  return { kind: "custom", hostname: host };
}
