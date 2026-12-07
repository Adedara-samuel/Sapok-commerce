import Link from "next/link";
import { requireVendor } from "@/server/auth/vendor";
import { getActiveTheme } from "@/server/store/themes";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { primaryStoreUrl } from "@/server/tenancy/domains";
import { parseTheme } from "@/server/storefront/context";
import { db } from "@/server/db";
import { themeConfigSchema } from "@/lib/themes/schema";
import { getTemplate } from "@/lib/themes/templates";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui/primitives";
import { StoreEditor } from "./editor";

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
  if (!theme)
    return (
      <Card>
        <EmptyState
          title="No template selected"
          description="Choose a template to start designing your store."
          action={
            <Button asChild>
              <Link href="/vendor/store/templates">Browse templates</Link>
            </Button>
          }
        />
      </Card>
    );

  const draft = parseTheme(theme.draftConfig, theme.templateKey);
  const pub = theme.publishedConfig ? themeConfigSchema.safeParse(theme.publishedConfig) : null;
  const editable = ctx.access === "full";

  return (
    <>
      <PageHeader title="Store editor" description="Design your storefront. Changes stay in your draft until you publish." />
      {!editable && (
        <Notice tone="warning" className="mb-4">
          Your subscription isn&apos;t active. You can look around, but saving and publishing are disabled.
        </Notice>
      )}
      <StoreEditor
        themeId={theme.id}
        templateName={getTemplate(theme.templateKey).name}
        initial={draft}
        published={pub?.success ? pub.data : null}
        advanced={ents["storefront.advancedCustomization"].enabled}
        previewUrl={`/store/${encodeURIComponent(ctx.tenant.slug)}?preview=draft`}
        liveUrl={liveUrl}
        versions={theme.versions.map((v) => ({ id: v.id, version: v.version, createdAt: v.createdAt.toISOString() }))}
        categories={categories}
        canPublish={editable}
      />
    </>
  );
}
