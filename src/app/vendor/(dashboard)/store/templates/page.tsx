import Link from "next/link";
import { Check, Palette } from "lucide-react";
import { requireVendor } from "@/server/auth/vendor";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { db } from "@/server/db";
import { TEMPLATES } from "@/lib/themes/templates";
import { Badge, PageHeader } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { ApplyTemplate } from "./apply";

export const metadata = { title: "Templates" };

export default async function TemplatesPage() {
  const ctx = await requireVendor("theme.manage");
  const t = ctx.tenant.id;
  const [ents, store, themes] = await Promise.all([
    getTenantEntitlements(t),
    db.store.findUnique({ where: { tenantId: t }, select: { activeThemeId: true } }),
    db.storeTheme.findMany({ where: { tenantId: t }, select: { id: true, templateKey: true } }),
  ]);
  const activeKey = themes.find((x) => x.id === store?.activeThemeId)?.templateKey;
  const saved = new Set(themes.map((x) => x.templateKey));
  const premiumOk = ents["templates.premium"].enabled;
  const canWrite = ctx.access === "full";
  const canBill = ctx.permissions.includes("billing.manage");
  const ordered = [...TEMPLATES].sort((a, b) => (a.key === activeKey ? -1 : b.key === activeKey ? 1 : 0));

  return (
    <>
      <PageHeader
        title="Templates"
        description="Each template is designed for an industry. Switching changes only how your store looks; your products and orders stay put."
        actions={
          <Button variant="secondary" asChild>
            <Link href="/vendor/store/editor">
              <Palette /> Open store editor
            </Link>
          </Button>
        }
      />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {ordered.map((tpl) => {
          const active = tpl.key === activeKey;
          const locked = tpl.premium && !premiumOk;
          return (
            <article key={tpl.key} className={`flex flex-col overflow-hidden rounded-xl border bg-surface shadow-sm ${active ? "border-brand ring-1 ring-brand" : "border-line"}`}>
              <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={tpl.previewImage} alt={`${tpl.name} preview`} loading="lazy" className="size-full object-cover" />
                <div className="absolute left-3 top-3 flex gap-1.5">
                  {active && (
                    <Badge tone="brand" className="bg-surface">
                      <Check className="size-3" /> Live
                    </Badge>
                  )}
                  {tpl.premium && <Badge tone="progress" className="bg-surface">Premium</Badge>}
                </div>
                <div className="absolute bottom-3 right-3 flex gap-1 rounded-full bg-surface/90 p-1 shadow-sm" aria-hidden>
                  {[tpl.config.colors.primary, tpl.config.colors.accent, tpl.config.colors.background].map((c, i) => (
                    <span key={i} className="size-4 rounded-full border border-line" style={{ background: c }} />
                  ))}
                </div>
              </div>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-ink">{tpl.name}</h2>
                  <div className="text-xs text-muted">{tpl.industry}</div>
                </div>
                <p className="text-sm text-ink-2">{tpl.description}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {tpl.highlights.map((h) => (
                    <li key={h} className="rounded-md bg-surface-2 px-2 py-0.5 text-[11px] text-ink-2">
                      {h}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-2">
                  {active ? (
                    <Button size="sm" variant="secondary" className="w-full" asChild>
                      <Link href="/vendor/store/editor">Customise</Link>
                    </Button>
                  ) : canWrite ? (
                    <ApplyTemplate templateKey={tpl.key} name={tpl.name} locked={locked} hasSaved={saved.has(tpl.key)} canBill={canBill} />
                  ) : (
                    <Button size="sm" variant="secondary" className="w-full" disabled>
                      Renew to switch
                    </Button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
