/** Per-store and data-driven: rendered on request, never at build time. */
export const dynamic = "force-dynamic";

import { headers } from "next/headers";
import { loadStore } from "@/server/storefront/context";

export async function GET(_req: Request, { params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  const h = await headers();
  const load = await loadStore(site);
  // Only the store's own host is indexable; preview paths on the app host never are.
  if (load.kind !== "ok" || h.get("x-sapok-surface") !== "store") {
    return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain" } });
  }
  const body = ["User-agent: *", "Allow: /", "Disallow: /cart", "Disallow: /checkout", "Disallow: /account", "Disallow: /track/", `Sitemap: ${load.ctx.canonicalOrigin}/sitemap.xml`, ""].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain", "Cache-Control": "public, max-age=3600" } });
}
