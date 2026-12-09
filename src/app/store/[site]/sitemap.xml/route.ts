/** Per-store and data-driven: rendered on request, never at build time. */
export const dynamic = "force-dynamic";

import { loadStore } from "@/server/storefront/context";
import { db } from "@/server/db";

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

export async function GET(_req: Request, { params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  const load = await loadStore(site);
  if (load.kind !== "ok" || !load.ctx.canonicalOrigin) return new Response("Not found", { status: 404 });
  const origin = load.ctx.canonicalOrigin;
  const [products, categories] = await Promise.all([
    db.product.findMany({ where: { tenantId: load.tenantId, status: "ACTIVE", deletedAt: null }, select: { slug: true, updatedAt: true }, take: 5000 }),
    db.category.findMany({ where: { tenantId: load.tenantId, isActive: true }, select: { slug: true } }),
  ]);
  const p = load.ctx.store.policies;
  const urls = [
    { loc: `${origin}/`, priority: "1.0" },
    { loc: `${origin}/shop`, priority: "0.9" },
    ...categories.map((c) => ({ loc: `${origin}/shop?category=${encodeURIComponent(c.slug)}`, priority: "0.7" })),
    ...products.map((x) => ({ loc: `${origin}/products/${encodeURIComponent(x.slug)}`, lastmod: x.updatedAt.toISOString(), priority: "0.8" })),
    ...(["about", "shipping", "returns", "privacy", "terms"] as const).filter((k) => p[k]?.trim()).map((k) => ({ loc: `${origin}/pages/${k}`, priority: "0.3" })),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `<url><loc>${esc(u.loc)}</loc>${"lastmod" in u && u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}<priority>${u.priority}</priority></url>`)
    .join("\n")}\n</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
