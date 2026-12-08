"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import type { ThemeSection } from "@/lib/themes/schema";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { ImageUploader } from "@/components/app/image-uploader";
import type { ActionResult } from "@/server/http";

type Sign = () => Promise<ActionResult<{ uploadUrl: string; apiKey: string; timestamp: number; signature: string; folder: string; allowedFormats: string; maxBytes: number }>>;
type Props<T extends ThemeSection> = { s: T; set: (patch: Partial<T>) => void; sign: Sign; locked: boolean; categories: { slug: string; name: string }[] };

const LinkHint = "A page in your store, e.g. /shop or /shop?category=dresses";

type Loose = { id: string } & Record<string, unknown>;
type LooseSet = (p: Record<string, unknown>) => void;

function Txt({ s, set, k, label, max, area, hint }: { s: Loose; set: LooseSet; k: string; label: string; max: number; area?: boolean; hint?: string }) {
  const id = `${s.id}-${k}`;
  const v = String(s[k] ?? "");
  return (
    <Field label={label} htmlFor={id} hint={hint ?? `${v.length}/${max}`}>
      {area ? (
        <Textarea id={id} value={v} maxLength={max} onChange={(e) => set({ [k]: e.target.value })} className="min-h-[72px]" />
      ) : (
        <Input id={id} value={v} maxLength={max} onChange={(e) => set({ [k]: e.target.value })} />
      )}
    </Field>
  );
}

function Img({ s, set, k, label, sign }: { s: Loose; set: LooseSet; k: string; label: string; sign: Sign }) {
  const v = String(s[k] ?? "");
  return (
    <Field label={label}>
      <ImageUploader single value={v ? [{ url: v }] : []} onChange={(x) => set({ [k]: x[0]?.url ?? "" })} sign={sign} />
    </Field>
  );
}

function Pick({ s, set, k, label, options, disabled }: { s: Loose; set: LooseSet; k: string; label: string; options: [string, string][]; disabled?: boolean }) {
  const id = `${s.id}-${k}`;
  return (
    <Field label={label} htmlFor={id}>
      <Select id={id} value={String(s[k])} disabled={disabled} onChange={(e) => set({ [k]: typeof s[k] === "boolean" ? e.target.value === "true" : /^\d+$/.test(e.target.value) && typeof s[k] === "number" ? Number(e.target.value) : e.target.value })}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
    </Field>
  );
}

type TileT = { title: string; text: string; href: string; imageUrl: string; tone: "primary" | "accent" | "dark" | "light" };

/** Editable list of promo tiles (title, text, link, image, colour). */
function TilesEditor({ tiles, onChange, sign, max, min = 0, noun = "tile" }: { tiles: TileT[]; onChange: (t: TileT[]) => void; sign: Sign; max: number; min?: number; noun?: string }) {
  const upd = (i: number, patch: Partial<TileT>) => onChange(tiles.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <div className="flex flex-col gap-3">
      {tiles.map((t, i) => (
        <div key={i} className="grid gap-2 rounded-lg border border-line p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-2">{noun[0].toUpperCase() + noun.slice(1)} {i + 1}</span>
            {tiles.length > min && (
              <Button variant="danger-ghost" size="icon" aria-label={`Remove ${noun} ${i + 1}`} onClick={() => onChange(tiles.filter((_, j) => j !== i))}>
                <Trash2 />
              </Button>
            )}
          </div>
          <Input aria-label="Title" placeholder="Title" value={t.title} maxLength={60} onChange={(e) => upd(i, { title: e.target.value })} />
          <Input aria-label="Text" placeholder="Short text, e.g. Up to 40% off" value={t.text} maxLength={100} onChange={(e) => upd(i, { text: e.target.value })} />
          <Input aria-label="Link" placeholder="/shop?category=phones" value={t.href} maxLength={200} onChange={(e) => upd(i, { href: e.target.value })} />
          <Select aria-label="Colour" value={t.tone} onChange={(e) => upd(i, { tone: e.target.value as TileT["tone"] })}>
            <option value="light">Light</option>
            <option value="primary">Brand colour</option>
            <option value="accent">Accent colour</option>
            <option value="dark">Dark</option>
          </Select>
          <ImageUploader single value={t.imageUrl ? [{ url: t.imageUrl }] : []} onChange={(x) => upd(i, { imageUrl: x[0]?.url ?? "" })} sign={sign} />
        </div>
      ))}
      {tiles.length < max && (
        <Button variant="ghost" size="sm" onClick={() => onChange([...tiles, { title: "New offer", text: "", href: "/shop", imageUrl: "", tone: "light" }])}>
          <Plus /> Add {noun}
        </Button>
      )}
    </div>
  );
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SectionForm(props: Props<ThemeSection>) {
  const { s, set, sign, locked, categories } = props;
  const p = { s: s as unknown as Loose, set: set as unknown as LooseSet };
  switch (s.type) {
    case "hero-slider":
      return (
        <div className="flex flex-col gap-4">
          {s.slides.map((sl, i) => {
            const updS = (patch: Partial<typeof sl>) => set({ slides: s.slides.map((x, j) => (j === i ? { ...x, ...patch } : x)) } as Partial<ThemeSection>);
            return (
              <div key={i} className="grid gap-2 rounded-lg border border-line p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink-2">Slide {i + 1}</span>
                  {s.slides.length > 1 && (
                    <Button variant="danger-ghost" size="icon" aria-label={`Remove slide ${i + 1}`} onClick={() => set({ slides: s.slides.filter((_, j) => j !== i) } as Partial<ThemeSection>)}>
                      <Trash2 />
                    </Button>
                  )}
                </div>
                <Input aria-label="Small heading" placeholder="Small heading, e.g. New in" value={sl.eyebrow} maxLength={60} onChange={(e) => updS({ eyebrow: e.target.value })} />
                <Input aria-label="Heading" placeholder="Heading" value={sl.heading} maxLength={100} onChange={(e) => updS({ heading: e.target.value })} />
                <Textarea aria-label="Subheading" placeholder="Subheading" value={sl.subheading} maxLength={200} className="min-h-[56px]" onChange={(e) => updS({ subheading: e.target.value })} />
                <div className="grid grid-cols-2 gap-2">
                  <Input aria-label="Button text" placeholder="Button text" value={sl.ctaLabel} maxLength={40} onChange={(e) => updS({ ctaLabel: e.target.value })} />
                  <Input aria-label="Button link" placeholder="/shop" value={sl.ctaHref} maxLength={200} onChange={(e) => updS({ ctaHref: e.target.value })} />
                </div>
                <ImageUploader single value={sl.imageUrl ? [{ url: sl.imageUrl }] : []} onChange={(x) => updS({ imageUrl: x[0]?.url ?? "" })} sign={sign} />
              </div>
            );
          })}
          {s.slides.length < 5 && (
            <Button variant="ghost" size="sm" onClick={() => set({ slides: [...s.slides, { eyebrow: "", heading: "New slide", subheading: "", ctaLabel: "Shop now", ctaHref: "/shop", imageUrl: "" }] } as Partial<ThemeSection>)}>
              <Plus /> Add slide
            </Button>
          )}
          <Pick {...p} k="autoplay" label="Rotate automatically" options={[["true", "Yes, every few seconds"], ["false", "No, shoppers swipe"]]} />
          <Field label="Side tiles" hint="Up to 2 promo tiles shown beside the slider on large screens.">
            <TilesEditor tiles={s.sideTiles} onChange={(t) => set({ sideTiles: t } as Partial<ThemeSection>)} sign={sign} max={2} />
          </Field>
        </div>
      );
    case "flash-deals":
      return (
        <div className="flex flex-col gap-4">
          <Txt {...p} k="heading" label="Heading" max={60} />
          <Txt {...p} k="subheading" label="Subheading" max={120} />
          <Field label="Deal ends" htmlFor={`${s.id}-ends`} hint="Use a real end time. The section hides itself automatically once it passes. Leave empty for no countdown.">
            <Input id={`${s.id}-ends`} type="datetime-local" value={toLocalInput(s.endsAt)} onChange={(e) => set({ endsAt: e.target.value ? new Date(e.target.value).toISOString() : "" } as Partial<ThemeSection>)} />
          </Field>
          <Pick {...p} k="limit" label="Products shown" options={[4, 6, 8, 10, 12, 16, 20, 24].map((n) => [String(n), String(n)])} />
          <Pick {...p} k="showStock" label="Show stock left" options={[["true", "Yes (only for products whose stock you track)"], ["false", "No"]]} />
          <p className="text-xs text-muted">Shows your products that have a sale price (a &ldquo;compare at&rdquo; price higher than the price).</p>
        </div>
      );
    case "deal-tiles":
      return (
        <div className="flex flex-col gap-4">
          <Txt {...p} k="heading" label="Heading" max={80} hint="Optional" />
          <TilesEditor tiles={s.tiles} onChange={(t) => set({ tiles: t } as Partial<ThemeSection>)} sign={sign} max={6} min={1} />
        </div>
      );
    case "stats-strip":
      return (
        <div className="flex flex-col gap-3">
          <Txt {...p} k="heading" label="Heading" max={80} hint="Optional" />
          {s.items.map((it, i) => (
            <div key={i} className="grid grid-cols-[110px_1fr_auto] gap-2">
              <Input aria-label="Figure" placeholder="24h" value={it.value} maxLength={20} onChange={(e) => set({ items: s.items.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) } as Partial<ThemeSection>)} />
              <Input aria-label="Label" placeholder="Dispatch on most orders" value={it.label} maxLength={60} onChange={(e) => set({ items: s.items.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) } as Partial<ThemeSection>)} />
              <Button variant="danger-ghost" size="icon" aria-label="Remove figure" onClick={() => set({ items: s.items.filter((_, j) => j !== i) } as Partial<ThemeSection>)}>
                <Trash2 />
              </Button>
            </div>
          ))}
          <p className="text-xs text-muted">Only publish figures that are true for your business.</p>
          {s.items.length < 4 && (
            <Button variant="ghost" size="sm" onClick={() => set({ items: [...s.items, { value: "", label: "" }] } as Partial<ThemeSection>)}>
              <Plus /> Add figure
            </Button>
          )}
        </div>
      );
    case "hero":
      return (
        <div className="flex flex-col gap-4">
          <Pick {...p} k="variant" label="Layout" disabled={locked} options={[["editorial", "Editorial (full image)"], ["split", "Split (image + text)"], ["banner", "Banner"], ["minimal", "Minimal (text only)"], ["menu", "Menu (food)"], ["technical", "Technical"]]} />
          <Txt {...p} k="eyebrow" label="Small heading" max={60} />
          <Txt {...p} k="heading" label="Heading" max={120} />
          <Txt {...p} k="subheading" label="Subheading" max={280} area />
          <Img {...p} k="imageUrl" label="Image" sign={sign} />
          <div className="grid grid-cols-2 gap-3">
            <Txt {...p} k="ctaLabel" label="Button text" max={40} />
            <Txt {...p} k="ctaHref" label="Button link" max={200} hint={LinkHint} />
            <Txt {...p} k="secondaryLabel" label="Second button" max={40} />
            <Txt {...p} k="secondaryHref" label="Second link" max={200} hint="Optional" />
          </div>
          <Pick {...p} k="align" label="Text alignment" options={[["left", "Left"], ["center", "Centre"]]} />
        </div>
      );
    case "category-grid":
      return (
        <div className="flex flex-col gap-4">
          <Txt {...p} k="heading" label="Heading" max={80} />
          <Pick {...p} k="style" label="Style" disabled={locked} options={[["tiles", "Image tiles"], ["circles", "Circles"], ["bubbles", "Bubbles (marketplace)"], ["pills", "Pills"], ["rooms", "Rooms (large)"]]} />
          <Pick {...p} k="limit" label="Categories shown" options={[2, 3, 4, 6, 8, 10, 12].map((n) => [String(n), String(n)])} />
        </div>
      );
    case "product-grid":
      return (
        <div className="flex flex-col gap-4">
          <Txt {...p} k="heading" label="Heading" max={80} />
          <Txt {...p} k="subheading" label="Subheading" max={200} />
          <Pick {...p} k="source" label="Products" options={[["featured", "Featured products"], ["newest", "Newest"], ["bestsellers", "Best sellers"], ["on-sale", "On sale"], ["category", "From a category"]]} />
          {s.source === "category" && (
            <Field label="Category" htmlFor={`${s.id}-cat`}>
              <Select id={`${s.id}-cat`} value={s.categorySlug} onChange={(e) => set({ categorySlug: e.target.value } as Partial<ThemeSection>)}>
                <option value="">Choose a category</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Pick {...p} k="layout" label="Display as" options={[["grid", "Grid"], ["carousel", "Swipeable carousel"]]} />
          <div className="grid grid-cols-2 gap-3">
            <Pick {...p} k="limit" label="Number of products" options={[2, 3, 4, 6, 8, 10, 12, 16, 20, 24].map((n) => [String(n), String(n)])} />
            <Pick {...p} k="columns" label="Columns" disabled={locked} options={[2, 3, 4, 5].map((n) => [String(n), String(n)])} />
          </div>
        </div>
      );
    case "collection-feature":
      return (
        <div className="flex flex-col gap-4">
          <Txt {...p} k="eyebrow" label="Small heading" max={60} />
          <Txt {...p} k="heading" label="Heading" max={100} />
          <Txt {...p} k="text" label="Text" max={400} area />
          <Img {...p} k="imageUrl" label="Image" sign={sign} />
          <div className="grid grid-cols-2 gap-3">
            <Txt {...p} k="ctaLabel" label="Button text" max={40} />
            <Txt {...p} k="ctaHref" label="Button link" max={200} hint={LinkHint} />
          </div>
          <Pick {...p} k="imageSide" label="Image position" disabled={locked} options={[["left", "Left"], ["right", "Right"]]} />
        </div>
      );
    case "promo-banner":
      return (
        <div className="flex flex-col gap-4">
          <Txt {...p} k="heading" label="Heading" max={100} />
          <Txt {...p} k="text" label="Text" max={240} area />
          <div className="grid grid-cols-2 gap-3">
            <Txt {...p} k="ctaLabel" label="Button text" max={40} />
            <Txt {...p} k="ctaHref" label="Button link" max={200} hint={LinkHint} />
          </div>
          <Img {...p} k="imageUrl" label="Background image" sign={sign} />
          <Pick {...p} k="tone" label="Colour" options={[["primary", "Brand colour"], ["accent", "Accent colour"], ["dark", "Dark"], ["light", "Light"]]} />
        </div>
      );
    case "lookbook":
      return (
        <div className="flex flex-col gap-4">
          <Txt {...p} k="heading" label="Heading" max={80} />
          <Field label="Images" hint="Up to 6. Captions can be edited below.">
            <ImageUploader value={s.images.map((i) => ({ url: i.url }))} max={6} onChange={(v) => set({ images: v.map((x) => ({ url: x.url, caption: s.images.find((i) => i.url === x.url)?.caption ?? "" })) } as Partial<ThemeSection>)} sign={sign} />
          </Field>
          {s.images.map((im, i) => (
            <Input key={im.url} value={im.caption} maxLength={80} placeholder={`Caption for image ${i + 1}`} aria-label={`Caption for image ${i + 1}`} onChange={(e) => set({ images: s.images.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)) } as Partial<ThemeSection>)} />
          ))}
        </div>
      );
    case "value-props":
      return (
        <div className="flex flex-col gap-3">
          {s.items.map((it, i) => (
            <div key={i} className="grid gap-2 rounded-lg border border-line p-3">
              <div className="grid grid-cols-[120px_1fr_auto] gap-2">
                <Select aria-label="Icon" value={it.icon} onChange={(e) => set({ items: s.items.map((x, j) => (j === i ? { ...x, icon: e.target.value as typeof it.icon } : x)) } as Partial<ThemeSection>)}>
                  {["truck", "shield", "refresh", "sparkles", "leaf", "clock", "award", "headset", "wallet", "box"].map((ic) => (
                    <option key={ic} value={ic}>
                      {ic[0].toUpperCase() + ic.slice(1)}
                    </option>
                  ))}
                </Select>
                <Input aria-label="Title" value={it.title} maxLength={40} onChange={(e) => set({ items: s.items.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) } as Partial<ThemeSection>)} />
                <Button variant="danger-ghost" size="icon" aria-label="Remove item" onClick={() => set({ items: s.items.filter((_, j) => j !== i) } as Partial<ThemeSection>)}>
                  <Trash2 />
                </Button>
              </div>
              <Input aria-label="Description" value={it.text} maxLength={120} placeholder="Short description" onChange={(e) => set({ items: s.items.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) } as Partial<ThemeSection>)} />
            </div>
          ))}
          {s.items.length < 4 && (
            <Button variant="ghost" size="sm" onClick={() => set({ items: [...s.items, { icon: "sparkles", title: "New benefit", text: "" }] } as Partial<ThemeSection>)}>
              <Plus /> Add item
            </Button>
          )}
        </div>
      );
    case "testimonials":
      return (
        <div className="flex flex-col gap-3">
          <Txt {...p} k="heading" label="Heading" max={80} />
          {s.items.map((it, i) => (
            <div key={i} className="grid gap-2 rounded-lg border border-line p-3">
              <Textarea aria-label="Quote" value={it.quote} maxLength={280} className="min-h-[64px]" onChange={(e) => set({ items: s.items.map((x, j) => (j === i ? { ...x, quote: e.target.value } : x)) } as Partial<ThemeSection>)} />
              <div className="flex gap-2">
                <Input aria-label="Customer name" value={it.author} maxLength={60} placeholder="Customer name" onChange={(e) => set({ items: s.items.map((x, j) => (j === i ? { ...x, author: e.target.value } : x)) } as Partial<ThemeSection>)} />
                <Button variant="danger-ghost" size="icon" aria-label="Remove testimonial" onClick={() => set({ items: s.items.filter((_, j) => j !== i) } as Partial<ThemeSection>)}>
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}
          <p className="text-xs text-muted">Only publish genuine customer feedback.</p>
          {s.items.length < 6 && (
            <Button variant="ghost" size="sm" onClick={() => set({ items: [...s.items, { quote: "", author: "" }] } as Partial<ThemeSection>)}>
              <Plus /> Add testimonial
            </Button>
          )}
        </div>
      );
    case "newsletter":
      return (
        <div className="flex flex-col gap-4">
          <Txt {...p} k="heading" label="Heading" max={80} />
          <Txt {...p} k="text" label="Text" max={200} area />
        </div>
      );
    case "rich-text":
      return (
        <div className="flex flex-col gap-4">
          <Txt {...p} k="heading" label="Heading" max={100} />
          <Txt {...p} k="body" label="Text" max={1500} area hint="Plain text. Blank lines start new paragraphs." />
          <Pick {...p} k="align" label="Alignment" options={[["center", "Centre"], ["left", "Left"]]} />
        </div>
      );
    case "brand-strip":
      return <Txt {...p} k="heading" label="Heading" max={80} hint="Shows the logos of brands you've added under Catalog." />;
  }
}
