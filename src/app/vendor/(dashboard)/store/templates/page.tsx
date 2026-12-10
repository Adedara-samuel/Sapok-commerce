import { requireVendor } from "@/server/auth/vendor";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { db } from "@/server/db";
import { TemplatesView } from "./view";

export const metadata = { title: "Templates" };

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ style?: string }> }) {
  const ctx = await requireVendor("theme.manage");
  const { style } = await searchParams;
  const t = ctx.tenant.id;
  const [ents, store, themes] = await Promise.all([
    getTenantEntitlements(t),
    db.store.findUnique({ where: { tenantId: t }, select: { activeThemeId: true } }),
    db.storeTheme.findMany({ where: { tenantId: t }, select: { id: true, templateKey: true } }),
  ]);
  return (
    <TemplatesView
      base="/vendor"
      style={style}
      activeKey={themes.find((x) => x.id === store?.activeThemeId)?.templateKey}
      saved={themes.map((x) => x.templateKey)}
      premiumOk={ents["templates.premium"].enabled}
      canWrite={ctx.access === "full"}
      canBill={ctx.permissions.includes("billing.manage")}
    />
  );
}
