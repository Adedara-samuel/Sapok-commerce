import { Check } from "lucide-react";
import { requireDemo } from "../../../gate";
import { TEMPLATES } from "@/lib/themes/templates";
import { Badge, PageHeader } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { ApplyDemoTemplate } from "./apply";

export const metadata = { title: "Templates" };

export default async function DemoTemplatesPage() {
  const s = await requireDemo("/demo/vendor/store/templates", "vendor");
  const activeFonts = `${s.theme.fonts.heading}|${s.theme.colors.primary}|${s.theme.header.variant}`;
  return (
    <>
      <PageHeader
        title="Templates"
        description={`Switch SAPOK FASHION to any of the ${TEMPLATES.length} modern and classic templates, then open the storefront to see the change. Products and orders stay the same.`}
        actions={
          <Button variant="secondary" asChild>
            <a href="/demo/store" target="_blank" rel="noreferrer">Open storefront</a>
          </Button>
        }
      />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {TEMPLATES.map((t) => {
          const active = `${t.config.fonts.heading}|${t.config.colors.primary}|${t.config.header.variant}` === activeFonts;
          return (
            <article key={t.key} className={`flex flex-col overflow-hidden rounded-xl border bg-surface shadow-sm ${active ? "border-brand ring-1 ring-brand" : "border-line"}`}>
              <div className="relative aspect-[16/10] bg-surface-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.previewImage} alt="" loading="eager" decoding="async" className="size-full object-cover" />
                <div className="absolute left-3 top-3 flex gap-1.5">
                  {active && <Badge tone="brand" className="bg-surface"><Check className="size-3" /> Live</Badge>}
                  {t.premium && <Badge tone="progress" className="bg-surface">Premium</Badge>}
                </div>
              </div>
              <div className="flex flex-1 flex-col gap-2 p-4">
                <h2 className="font-display text-base font-semibold text-ink">{t.name}</h2>
                <div className="text-xs text-muted">{t.industry}</div>
                <p className="flex-1 text-sm text-ink-2">{t.description}</p>
                {!active && <ApplyDemoTemplate templateKey={t.key} />}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
