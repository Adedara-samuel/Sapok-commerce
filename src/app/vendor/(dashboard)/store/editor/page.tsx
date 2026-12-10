import { requireVendor } from "@/server/auth/vendor";
import { getActiveTheme } from "@/server/store/themes";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { primaryStoreUrl } from "@/server/tenancy/domains";
import { parseTheme } from "@/server/storefront/context";
import { db } from "@/server/db";
import { themeConfigSchema } from "@/lib/themes/schema";
import { getTemplate } from "@/lib/themes/templates";
import { StoreEditorView } from "./view";

export const metadata = { title: "Store editor" };

export default async function StoreEditorPage() {
  const ctx = await requireVendor("theme.manage");
  const t = ctx.tenant.id;
  const [theme, ents, liveUrl, categories] = await Promise.all([
    getActiveTheme(t),
    getTenantEntitlements(t),
    primaryStoreUrl(t),
    db.category.findMany({ where: { tenantId: t, isActive: true }, select: { slug: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const pub = theme?.publishedConfig ? themeConfigSchema.safeParse(theme.publishedConfig) : null;
  return (
    <StoreEditorView
      base="/vendor"
      data={
        theme
          ? {
              themeId: theme.id,
              templateName: getTemplate(theme.templateKey).name,
              draft: parseTheme(theme.draftConfig, theme.templateKey),
              published: pub?.success ? pub.data : null,
              versions: theme.versions.map((v) => ({ id: v.id, version: v.version, createdAt: v.createdAt.toISOString() })),
            }
          : null
      }
      advanced={ents["storefront.advancedCustomization"].enabled}
      previewUrl={`/store/${encodeURIComponent(ctx.tenant.slug)}?preview=draft`}
      liveUrl={liveUrl}
      categories={categories}
      editable={ctx.access === "full"}
    />
  );
}
