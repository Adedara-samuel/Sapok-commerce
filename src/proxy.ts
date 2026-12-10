import { NextResponse, type NextRequest } from "next/server";
import { classifyHost, platformHosts } from "@/lib/hosts";

/**
 * Hostname-based routing (wildcard DNS *.ROOT_DOMAIN points at this app).
 *
 *  - App host(s): served as-is (/, /admin, /vendor, /demo, /store/<label> preview).
 *  - <label>.ROOT_DOMAIN: rewritten to /store/<label>/<path>.
 *  - Custom domains: rewritten to /store/<hostname>/<path> (resolved + verified in the store layout).
 *  - Demo host: rewritten to /demo/<path>.
 *
 * The proxy does no database work; tenant lookup, alias redirects and license
 * checks happen in the store layout. Internal headers are always stripped from
 * the incoming request so clients cannot spoof them.
 */
const INTERNAL_HEADERS = ["x-store-base", "x-store-site", "x-sapok-surface", "x-store-preview", "x-pathname"];

export function proxy(req: NextRequest) {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  const kind = classifyHost(host, {
    rootDomain: process.env.ROOT_DOMAIN ?? "localhost:3000",
    appHosts: [...(process.env.APP_HOSTS ?? "localhost:3000").split(","), ...platformHosts()],
    demoHost: process.env.DEMO_HOST,
  });

  const headers = new Headers(req.headers);
  for (const h of INTERNAL_HEADERS) headers.delete(h);

  const { pathname, search } = req.nextUrl;

  headers.set("x-pathname", pathname);

  if (kind.kind === "app") {
    headers.set("x-sapok-surface", "app");
    // Draft preview is only a request flag here; the store layout authorises it against the vendor session.
    if ((pathname.startsWith("/store/") || pathname.startsWith("/demo/store")) && req.nextUrl.searchParams.get("preview") === "draft") headers.set("x-store-preview", "draft");
    return NextResponse.next({ request: { headers } });
  }

  if (kind.kind === "demo") {
    if (pathname.startsWith("/api/")) return NextResponse.next({ request: { headers } });
    headers.set("x-sapok-surface", "demo");
    if (req.nextUrl.searchParams.get("preview") === "draft") headers.set("x-store-preview", "draft");
    const target = pathname.startsWith("/demo") ? pathname : `/demo${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(new URL(`${target}${search}`, req.url), { request: { headers } });
  }

  const site = kind.kind === "subdomain" ? kind.label : kind.hostname;
  headers.set("x-sapok-surface", "store");
  headers.set("x-store-site", site);
  headers.set("x-store-base", ""); // links on a store host are root-relative

  // Storefront API is addressed by site; only allow the matching site from this host.
  if (pathname.startsWith("/api/")) {
    if (pathname.startsWith("/api/storefront/") && !pathname.startsWith(`/api/storefront/${encodeURIComponent(site)}/`)) {
      return NextResponse.json({ ok: false, error: { code: "FORBIDDEN", message: "Cross-store request blocked" } }, { status: 403 });
    }
    if (pathname.startsWith("/api/storefront/") || pathname.startsWith("/api/webhooks/")) {
      return NextResponse.next({ request: { headers } });
    }
    return NextResponse.json({ ok: false, error: { code: "NOT_FOUND", message: "Not found" } }, { status: 404 });
  }

  const target = `/store/${encodeURIComponent(site)}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(new URL(`${target}${search}`, req.url), { request: { headers } });
}

export const config = {
  // Platform icons are served from the app on every host (stores without their own favicon use Oja's).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|brand/).*)"],
};
