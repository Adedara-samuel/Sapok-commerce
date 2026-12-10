"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/primitives";
import { Checkbox, Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { TimePicker } from "@/components/ui/date-time";
import { ImageUploader } from "@/components/app/image-uploader";
import { useAction } from "@/components/app/use-action";
import { NIGERIAN_STATES, SUPPORTED_CURRENCIES, TIMEZONES } from "@/lib/nigeria";
import { useVendorActions } from "@/components/app/vendor-kit";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export type StoreSettingsDraft = {
  name: string;
  tagline: string;
  description: string;
  logoUrl: string;
  faviconUrl: string;
  bannerUrl: string;
  contactEmail: string;
  contactPhone: string;
  whatsapp: string;
  address: string;
  city: string;
  state: string;
  socialLinks: { instagram: string; facebook: string; x: string; tiktok: string; youtube: string };
  businessHours: { day: string; open: string; close: string; closed: boolean }[];
  currency: string;
  timezone: string;
  seoTitle: string;
  seoDescription: string;
  taxRateBps: number;
  taxInclusive: boolean;
};

export function OnlineToggle({ isOnline, message }: { isOnline: boolean; message: string }) {
  const [msg, setMsg] = React.useState(message);
  const { run, pending } = useAction(useVendorActions().setStoreOnlineAction);
  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center justify-between gap-4">
        <span>
          <span className="block text-sm font-medium text-ink">{isOnline ? "Your store is online" : "Your store is offline"}</span>
          <span className="block text-xs text-muted">{isOnline ? "Customers can browse and buy." : "Visitors see your message below instead of your products."}</span>
        </span>
        <Switch checked={isOnline} disabled={pending} onCheckedChange={(v) => run(v, msg)} aria-label="Store online" />
      </label>
      {!isOnline && (
        <div className="flex flex-col gap-2">
          <Textarea value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={240} placeholder="We're restocking and will be back on Monday." aria-label="Offline message" className="min-h-[64px]" />
          <div className="flex justify-end">
            <Button size="sm" variant="secondary" loading={pending} onClick={() => run(false, msg)}>
              Save message
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function StoreSettingsForm({ initial }: { initial: StoreSettingsDraft }) {
  const [s, setS] = React.useState<StoreSettingsDraft>(() => ({
    ...initial,
    businessHours: DAYS.map((day) => initial.businessHours.find((h) => h.day === day) ?? { day, open: "09:00", close: "18:00", closed: day === "Sunday" }),
  }));
  const [hoursOn, setHoursOn] = React.useState(initial.businessHours.length > 0);
  const { saveStoreSettingsAction, signUploadAction } = useVendorActions();
  const { run, pending, fields } = useAction(saveStoreSettingsAction);
  const set = <K extends keyof StoreSettingsDraft>(k: K, v: StoreSettingsDraft[K]) => setS((p) => ({ ...p, [k]: v }));
  const img = (k: "logoUrl" | "faviconUrl" | "bannerUrl") => ({ value: s[k] ? [{ url: s[k] }] : [], onChange: (v: { url: string }[]) => set(k, v[0]?.url ?? "") });

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        run({ ...s, businessHours: hoursOn ? s.businessHours : [] });
      }}
    >
      <Card>
        <CardHeader title="Store details" />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field label="Store name" htmlFor="s-name" required error={fields.name}>
            <Input id="s-name" value={s.name} onChange={(e) => set("name", e.target.value)} maxLength={120} />
          </Field>
          <Field label="Tagline" htmlFor="s-tag" hint="A short line under your name.">
            <Input id="s-tag" value={s.tagline} onChange={(e) => set("tagline", e.target.value)} maxLength={160} />
          </Field>
          <Field label="About your store" htmlFor="s-desc" className="sm:col-span-2">
            <Textarea id="s-desc" value={s.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Branding" description="Your logo and images appear across your storefront and emails." />
        <CardBody className="grid gap-6 sm:grid-cols-3">
          <Field label="Logo">
            <ImageUploader single {...img("logoUrl")} sign={() => signUploadAction("store")} />
          </Field>
          <Field label="Favicon" hint="Square, at least 64×64.">
            <ImageUploader single {...img("faviconUrl")} sign={() => signUploadAction("store")} />
          </Field>
          <Field label="Banner" hint="Used for social sharing previews.">
            <ImageUploader single {...img("bannerUrl")} sign={() => signUploadAction("store")} />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Contact & location" />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field label="Contact email" htmlFor="s-email" error={fields.contactEmail} hint="Receives new-order alerts.">
            <Input id="s-email" type="email" value={s.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} />
          </Field>
          <Field label="Phone" htmlFor="s-phone">
            <Input id="s-phone" type="tel" value={s.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} />
          </Field>
          <Field label="WhatsApp number" htmlFor="s-wa" hint="Adds a WhatsApp chat button to your store.">
            <Input id="s-wa" type="tel" value={s.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} placeholder="+234…" />
          </Field>
          <Field label="Address" htmlFor="s-addr">
            <Input id="s-addr" value={s.address} onChange={(e) => set("address", e.target.value)} />
          </Field>
          <Field label="City" htmlFor="s-city">
            <Input id="s-city" value={s.city} onChange={(e) => set("city", e.target.value)} />
          </Field>
          <Field label="State" htmlFor="s-state">
            <Select id="s-state" value={s.state} onChange={(e) => set("state", e.target.value)}>
              <option value="">Choose a state</option>
              {NIGERIAN_STATES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Social media" description="Full profile links, e.g. https://instagram.com/yourstore" />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          {(["instagram", "facebook", "x", "tiktok", "youtube"] as const).map((k) => (
            <Field key={k} label={k === "x" ? "X (Twitter)" : k[0].toUpperCase() + k.slice(1)} htmlFor={`s-${k}`}>
              <Input id={`s-${k}`} value={s.socialLinks[k]} onChange={(e) => set("socialLinks", { ...s.socialLinks, [k]: e.target.value })} placeholder="https://" />
            </Field>
          ))}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Business hours"
          description="Shown on your store's contact section."
          actions={<Switch checked={hoursOn} onCheckedChange={setHoursOn} aria-label="Show business hours" />}
        />
        {hoursOn && (
          <CardBody className="flex flex-col gap-2">
            {s.businessHours.map((h, i) => {
              const upd = (p: Partial<typeof h>) => set("businessHours", s.businessHours.map((x, j) => (j === i ? { ...x, ...p } : x)));
              return (
                <div key={h.day} className="grid grid-cols-[100px_1fr] items-center gap-3 sm:grid-cols-[120px_auto_1fr_1fr]">
                  <span className="text-sm font-medium text-ink">{h.day}</span>
                  <label className="flex items-center gap-2 text-[13px] text-ink-2">
                    <Checkbox checked={h.closed} onCheckedChange={(v) => upd({ closed: v === true })} /> Closed
                  </label>
                  {!h.closed && (
                    <>
                      <TimePicker value={h.open} onChange={(v) => upd({ open: v ?? "09:00" })} minuteStep={15} aria-label={`${h.day} opening time`} />
                      <TimePicker value={h.close} onChange={(v) => upd({ close: v ?? "18:00" })} minuteStep={15} aria-label={`${h.day} closing time`} />
                    </>
                  )}
                </div>
              );
            })}
          </CardBody>
        )}
      </Card>

      <Card>
        <CardHeader title="Tax & locale" />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field label="Tax rate (%)" htmlFor="s-tax" hint="Nigeria VAT is 7.5%. Use 0 if you don't charge VAT." error={fields.taxRateBps}>
            <Input id="s-tax" type="number" step="0.01" min={0} max={50} value={s.taxRateBps / 100} onChange={(e) => set("taxRateBps", Math.round(Number(e.target.value) * 100) || 0)} />
          </Field>
          <Field label="Prices shown" htmlFor="s-taxinc">
            <Select id="s-taxinc" value={s.taxInclusive ? "inc" : "exc"} onChange={(e) => set("taxInclusive", e.target.value === "inc")}>
              <option value="exc">Tax added at checkout</option>
              <option value="inc">Tax included in prices</option>
            </Select>
          </Field>
          <Field label="Currency" htmlFor="s-cur" hint="Changing currency doesn't convert existing prices.">
            <Select id="s-cur" value={s.currency} onChange={(e) => set("currency", e.target.value)}>
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Timezone" htmlFor="s-tz">
            <Select id="s-tz" value={s.timezone} onChange={(e) => set("timezone", e.target.value)}>
              {TIMEZONES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Search engine listing" description="How your home page appears on Google." />
        <CardBody className="grid gap-4">
          <Field label="Title" htmlFor="s-seot" hint={`${s.seoTitle.length}/70`}>
            <Input id="s-seot" value={s.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} maxLength={70} placeholder={s.name} />
          </Field>
          <Field label="Description" htmlFor="s-seod" hint={`${s.seoDescription.length}/170`}>
            <Textarea id="s-seod" value={s.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} maxLength={170} className="min-h-[64px]" />
          </Field>
        </CardBody>
      </Card>

      <div className="sticky bottom-4 z-10 flex justify-end">
        <Button type="submit" size="lg" loading={pending} className="shadow-lg">
          Save settings
        </Button>
      </div>
    </form>
  );
}

export type PoliciesDraft = { about: string; privacy: string; terms: string; shipping: string; returns: string; faq: { q: string; a: string }[] };

export function PoliciesForm({ initial }: { initial: PoliciesDraft }) {
  const [p, setP] = React.useState(initial);
  const { run, pending, fields } = useAction(useVendorActions().savePoliciesAction);
  const docs: { k: keyof Omit<PoliciesDraft, "faq">; label: string; hint: string }[] = [
    { k: "shipping", label: "Delivery policy", hint: "Delivery areas, timelines and fees." },
    { k: "returns", label: "Returns & refunds", hint: "What can be returned, and how refunds work." },
    { k: "privacy", label: "Privacy policy", hint: "How you use customers' information." },
    { k: "terms", label: "Terms of sale", hint: "The terms customers agree to when they buy." },
    { k: "about", label: "About us page", hint: "Your story. Shown on the About page." },
  ];
  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        run({ ...p, faq: p.faq.filter((f) => f.q.trim() && f.a.trim()) });
      }}
    >
      <Card>
        <CardHeader title="Store policies" description="Plain text; blank lines start new paragraphs. Each appears as a page linked from your store footer." />
        <CardBody className="flex flex-col gap-5">
          {docs.map((d) => (
            <Field key={d.k} label={d.label} htmlFor={`pol-${d.k}`} hint={d.hint} error={fields[d.k]}>
              <Textarea id={`pol-${d.k}`} value={p[d.k]} onChange={(e) => setP({ ...p, [d.k]: e.target.value })} className="min-h-[120px]" />
            </Field>
          ))}
        </CardBody>
      </Card>
      <Card>
        <CardHeader
          title="Frequently asked questions"
          actions={
            <Button type="button" variant="ghost" size="sm" onClick={() => setP({ ...p, faq: [...p.faq, { q: "", a: "" }] })} disabled={p.faq.length >= 30}>
              <Plus /> Add question
            </Button>
          }
        />
        <CardBody className="flex flex-col gap-3">
          {p.faq.length === 0 && <p className="text-sm text-muted">No questions yet.</p>}
          {p.faq.map((f, i) => (
            <div key={i} className="grid gap-2 rounded-lg border border-line p-3 sm:grid-cols-[1fr_auto]">
              <div className="flex flex-col gap-2">
                <Input value={f.q} onChange={(e) => setP({ ...p, faq: p.faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })} placeholder="Question" aria-label={`Question ${i + 1}`} maxLength={200} />
                <Textarea value={f.a} onChange={(e) => setP({ ...p, faq: p.faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)) })} placeholder="Answer" aria-label={`Answer ${i + 1}`} maxLength={1000} className="min-h-[64px]" />
              </div>
              <Button type="button" variant="danger-ghost" size="icon" aria-label={`Remove question ${i + 1}`} onClick={() => setP({ ...p, faq: p.faq.filter((_, j) => j !== i) })}>
                <Trash2 />
              </Button>
            </div>
          ))}
        </CardBody>
      </Card>
      <div className="flex justify-end">
        <Button type="submit" size="lg" loading={pending}>
          Save policies
        </Button>
      </div>
    </form>
  );
}
