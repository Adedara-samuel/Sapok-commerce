"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarCheck, Mail, Phone, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { DatePicker, TimePicker } from "@/components/ui/date-time";
import { useAction } from "@/components/app/use-action";
import { BUSINESS_CATEGORIES } from "@/lib/nigeria";
import { bookDemoAction } from "../actions";

export function BookDemoForm({ demoEnabled, planName }: { demoEnabled: boolean; planName?: string | null }) {
  const [f, setF] = React.useState({
    name: "",
    email: "",
    phone: "",
    businessName: "",
    category: "",
    monthlyOrders: "",
    message: planName ? `I'm interested in the ${planName} plan.` : "",
    website: "",
  });
  const [date, setDate] = React.useState<Date | null>(null);
  const [time, setTime] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const { run, pending, fields } = useAction(bookDemoAction, { success: false, refresh: false, onSuccess: () => setDone(true) });
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const today = React.useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  if (done)
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center">
        <div className="grid size-14 place-items-center rounded-full bg-brand-soft text-brand">
          <CalendarCheck className="size-7" />
        </div>
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Thanks, {f.name.split(" ")[0]}!</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">We&apos;ve received your request. A member of the SAPOK TECH team will contact you within one business day to confirm your demo.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {demoEnabled && (
            <Button asChild>
              <a href="/demo">Explore the live demo</a>
            </Button>
          )}
          <Button asChild variant="secondary">
            <Link href="/">Back to home</Link>
          </Button>
        </div>
      </div>
    );

  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        run({ ...f, preferredDate: date, preferredTime: time });
      }}
      noValidate
    >
      <Field label="Your name" htmlFor="bd-name" required error={fields.name}>
        <Input id="bd-name" value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" leading={<User />} required />
      </Field>
      <Field label="Work email" htmlFor="bd-email" required error={fields.email}>
        <Input id="bd-email" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" leading={<Mail />} required />
      </Field>
      <Field label="Phone / WhatsApp" htmlFor="bd-phone" error={fields.phone}>
        <Input id="bd-phone" type="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" leading={<Phone />} placeholder="+234…" />
      </Field>
      <Field label="Business name" htmlFor="bd-biz" required error={fields.businessName}>
        <Input id="bd-biz" value={f.businessName} onChange={(e) => set("businessName", e.target.value)} autoComplete="organization" required />
      </Field>
      <Field label="What do you sell?" htmlFor="bd-cat">
        <Select id="bd-cat" value={f.category} onChange={(e) => set("category", e.target.value)} placeholder="Choose a category">
          <option value="">Choose a category</option>
          {BUSINESS_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Orders per month (expected)" htmlFor="bd-orders">
        <Select id="bd-orders" value={f.monthlyOrders} onChange={(e) => set("monthlyOrders", e.target.value)}>
          <option value="">Not sure yet</option>
          <option value="0-50">Up to 50</option>
          <option value="50-200">50 – 200</option>
          <option value="200-1000">200 – 1,000</option>
          <option value="1000+">More than 1,000</option>
        </Select>
      </Field>
      <Field label="Preferred date" htmlFor="bd-date" error={fields.preferredDate} hint="Optional. We'll confirm by email.">
        <DatePicker id="bd-date" value={date} onChange={setDate} min={today} placeholder="Any day" />
      </Field>
      <Field label="Preferred time" htmlFor="bd-time" error={fields.preferredTime} hint="West Africa Time (WAT)">
        <TimePicker id="bd-time" value={time} onChange={setTime} minuteStep={30} placeholder="Any time" />
      </Field>
      <Field label="Anything we should know?" htmlFor="bd-msg" className="sm:col-span-2" error={fields.message}>
        <Textarea id="bd-msg" value={f.message} onChange={(e) => set("message", e.target.value)} maxLength={2000} placeholder="How you sell today, what you'd like to improve…" />
      </Field>
      {/* Honeypot: hidden from people and assistive tech */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="bd-website">Website</label>
        <input id="bd-website" tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set("website", e.target.value)} />
      </div>
      <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted">We use your details only to arrange your demo.</p>
        <Button type="submit" size="lg" loading={pending}>
          Request my demo
        </Button>
      </div>
    </form>
  );
}
