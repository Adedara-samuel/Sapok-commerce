"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, Building2, Eye, EyeOff, FileClock, Lock, Mail, Palette, Receipt, ShieldCheck, Sparkles, Truck, Wallet } from "lucide-react";
import type { ActionResult } from "@/server/http";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Notice } from "@/components/ui/primitives";
import { OjaLogo } from "./brand";
import { OjaSplash } from "./oja-splash";
import { MarketScene } from "./market-scene";
import { ThemeToggle } from "./shell";

const FEATURES = [
  { icon: Palette, name: "Oja Studio", text: "Design a beautiful store. No code, no designer." },
  { icon: Wallet, name: "Oja Pay", text: "Customers pay straight into your own Paystack." },
  { icon: Truck, name: "Oja Dispatch", text: "Delivery zones, fees and riders across Nigeria." },
  { icon: BarChart3, name: "Oja Insights", text: "See what sells and who buys, every day." },
];

const HQ_FEATURES = [
  { icon: Building2, name: "Vendors", text: "Onboard, approve and support every store." },
  { icon: Sparkles, name: "Plans & promos", text: "Prices, launch offers and entitlements." },
  { icon: Receipt, name: "Subscriptions", text: "Payments verified with Paystack, never assumed." },
  { icon: FileClock, name: "Audit log", text: "Every staff action is recorded." },
];

/**
 * Sign-in brand panel: a dictionary entry for "Ọjà" (what the name means) and
 * what Oja does, on warm paper (light) or deep green (dark). Decorative copy
 * only: no figures or claims that aren't true for every store.
 */
function BrandPanel({ admin }: { admin: boolean }) {
  const features = admin ? HQ_FEATURES : FEATURES;
  return (
    <aside className="relative hidden h-dvh overflow-hidden border-r border-line bg-[#fbf8f2] text-ink lg:flex lg:flex-col dark:bg-[#07140f]">
      {/* ruled-paper texture + soft brand light */}
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.5] [background-image:linear-gradient(to_bottom,color-mix(in_oklab,var(--line)_70%,transparent)_1px,transparent_1px)] [background-size:100%_44px] dark:opacity-[0.25]" />
      <div aria-hidden className="oja-orb pointer-events-none absolute -right-48 -top-48 size-[36rem] rounded-full opacity-40 blur-3xl" style={{ background: "var(--brand-glow)" }} />
      <div aria-hidden className="oja-orb pointer-events-none absolute -bottom-56 -left-40 size-[30rem] rounded-full opacity-20 blur-3xl [animation-delay:-7s]" style={{ background: "var(--accent)" }} />

      <div className="relative flex min-h-0 flex-1 flex-col px-12 py-8 xl:px-14">
        <Link href="/" aria-label="Oja home" className="w-fit">
          <OjaLogo suffix={admin ? "HQ" : undefined} />
        </Link>

        <div className="my-auto max-w-[32rem] py-6">
          {/* Dictionary entry */}
          <div className="oja-rise">
            <div className="flex items-end gap-4">
              <h2 className="font-display text-[68px] font-extrabold leading-[0.85] tracking-tight text-ink xl:text-[80px]">
                {admin ? "HQ" : "Ọjà"}
              </h2>
              <span className="mb-3 rounded-full border border-line bg-surface/70 px-2.5 py-1 font-mono text-[11px] text-muted backdrop-blur">
                {admin ? "/ eych·kyoo /" : "/ aw·jah /"}
              </span>
            </div>
            <p className="mt-3 text-[12px] font-semibold uppercase tracking-[0.2em] text-muted">
              noun · {admin ? "Oja by SAPOK" : "Yorùbá"}
            </p>
            <ol className="mt-4 flex flex-col gap-2 text-[15px] leading-relaxed text-ink-2">
              {admin ? (
                <>
                  <li className="flex gap-3"><span className="font-display font-bold text-faint">1.</span><span>The headquarters where SAPOK TECH staff run the Oja platform.</span></li>
                  <li className="flex gap-3"><span className="font-display font-bold text-brand">2.</span><span className="font-medium text-ink">Staff only. Every action here is recorded in the audit log.</span></li>
                </>
              ) : (
                <>
                  <li className="flex gap-3"><span className="font-display font-bold text-faint">1.</span><span>A market: the place where buyers and sellers meet.</span></li>
                  <li className="flex gap-3">
                    <span className="font-display font-bold text-brand">2.</span>
                    <span className="font-medium text-ink">
                      <span className="text-brand">Oja by SAPOK</span>: your market, online. A beautiful store, payments into your own account and deliveries that arrive.
                    </span>
                  </li>
                </>
              )}
            </ol>
          </div>

          <div className="my-6 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-faint [@media(max-height:700px)]:hidden">
            <span className="h-px flex-1 bg-line" /> {admin ? "What you manage" : "What Oja does for you"} <span className="h-px flex-1 bg-line" />
          </div>

          <ul className="grid grid-cols-2 gap-x-6 gap-y-4 [@media(max-height:700px)]:hidden">
            {features.map((f, i) => (
              <li key={f.name} className="oja-rise flex gap-3" style={{ animationDelay: `${120 + i * 90}ms` }}>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-brand shadow-sm">
                  <f.icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-[15px] font-bold text-ink">{f.name}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-muted">{f.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-end justify-between gap-6">
          <p className="max-w-[18rem] text-xs leading-relaxed text-faint">
            {admin ? "Oja HQ · SAPOK TECH" : "Made in Lagos for Nigerian businesses."}{" "}
            <a href="https://sapoktech.xyz" target="_blank" rel="noopener noreferrer" className="font-semibold text-muted hover:text-brand hover:underline">
              sapoktech.xyz
            </a>
          </p>
          {!admin && <MarketScene className="-mb-3 -mr-4 h-28 w-auto opacity-90 xl:h-32 [@media(max-height:820px)]:hidden" />}
        </div>
      </div>
    </aside>
  );
}

export function AuthLayout({ title, description, children, footer, suffix }: { title: string; description?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; suffix?: string }) {
  const admin = suffix === "HQ";
  return (
    <div className="grid min-h-dvh bg-canvas lg:h-dvh lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:overflow-hidden">
      <OjaSplash />
      <BrandPanel admin={admin} />
      <div className="relative flex min-h-dvh flex-col lg:h-dvh lg:min-h-0">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-64 opacity-50 [background:radial-gradient(60%_100%_at_50%_0%,var(--brand-glow),transparent)] lg:opacity-20" />
        <header className="relative flex h-16 items-center justify-between px-5 sm:px-8">
          <Link href="/" className="lg:invisible" aria-label="Oja home">
            <OjaLogo suffix={suffix} />
          </Link>
          <ThemeToggle />
        </header>
        <main className="relative flex flex-1 items-start justify-center px-4 pb-8 pt-2 sm:items-center sm:pt-0">
          <div className="oja-rise w-full max-w-[420px]">
            {/* Phones: the same story in one line */}
            <p className="mb-5 flex items-center justify-center gap-2 text-sm text-muted lg:hidden">
              <span className="rounded-md bg-brand-soft px-1.5 py-0.5 font-display text-[13px] font-bold text-brand">{admin ? "HQ" : "Ọjà"}</span>
              {admin ? "Staff only. Every action is audited." : "means market. Your market, online."}
            </p>
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-lg sm:p-8">
              <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{title}</h1>
              {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
              <div className="mt-6">{children}</div>
            </div>
            {footer && <div className="mt-5 text-center text-sm text-muted">{footer}</div>}
            <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-faint">
              <ShieldCheck className="size-3.5" /> Protected sign-in · Oja by{" "}
              <a href="https://sapoktech.xyz" target="_blank" rel="noopener noreferrer" className="font-medium hover:text-brand hover:underline">
                SAPOK TECH
              </a>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}

export function PasswordInput({ id, name, autoComplete, invalid, ...rest }: { id: string; name: string; autoComplete: string; invalid?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = React.useState(false);
  return (
    <Input
      id={id}
      name={name}
      type={show ? "text" : "password"}
      autoComplete={autoComplete}
      required
      aria-invalid={invalid || undefined}
      leading={<Lock />}
      trailing={
        <button type="button" onClick={() => setShow((s) => !s)} className="grid size-7 place-items-center rounded text-muted hover:text-ink" aria-label={show ? "Hide password" : "Show password"}>
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      }
      {...rest}
    />
  );
}

/** Email + password sign-in that calls a Server Action and navigates on success. */
export function LoginForm({
  action,
  redirectTo,
  forgotHref,
  defaultEmail,
  submitLabel = "Sign in",
}: {
  action: (input: { email: string; password: string }) => Promise<ActionResult<unknown>>;
  redirectTo: string;
  forgotHref?: string;
  defaultEmail?: string;
  submitLabel?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        startTransition(async () => {
          const res = await action({ email: String(fd.get("email") ?? ""), password: String(fd.get("password") ?? "") });
          if (res.ok) {
            router.replace(redirectTo);
            router.refresh();
          } else setError(res.error);
        });
      }}
    >
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={defaultEmail} leading={<Mail />} placeholder="you@company.com" />
      </Field>
      <Field
        label="Password"
        htmlFor="password"
        aside={
          forgotHref ? (
            <Link href={forgotHref} className="text-[13px] font-medium text-brand hover:underline">
              Forgot password?
            </Link>
          ) : undefined
        }
      >
        <PasswordInput id="password" name="password" autoComplete="current-password" />
      </Field>
      <Button type="submit" size="lg" loading={pending} className="mt-1 w-full">
        {submitLabel}
      </Button>
    </form>
  );
}

/** Email-only form (password reset request). Always shows the same confirmation to avoid account enumeration. */
export function RequestResetForm({ action }: { action: (email: string) => Promise<ActionResult<unknown>> }) {
  const [pending, startTransition] = React.useTransition();
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  if (done)
    return (
      <Notice tone="success" title="Check your inbox">
        If an account exists for that email, we&apos;ve sent a link to reset your password. The link expires in 1 hour.
      </Notice>
    );
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const email = String(new FormData(e.currentTarget).get("email") ?? "");
        startTransition(async () => {
          const res = await action(email);
          if (res.ok) setDone(true);
          else setError(res.error);
        });
      }}
    >
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required leading={<Mail />} />
      </Field>
      <Button type="submit" size="lg" loading={pending} className="w-full">
        Send reset link
      </Button>
    </form>
  );
}

/** Sets a new password from an emailed token (invitation acceptance or reset). */
export function SetPasswordForm({
  action,
  token,
  redirectTo,
  submitLabel,
  askName,
  defaultName,
}: {
  action: (input: { token: string; password: string; name?: string }) => Promise<ActionResult<unknown>>;
  token: string;
  redirectTo: string;
  submitLabel: string;
  askName?: boolean;
  defaultName?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const [fields, setFields] = React.useState<Record<string, string>>({});
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const password = String(fd.get("password") ?? "");
        if (password !== String(fd.get("confirm") ?? "")) {
          setFields({ confirm: "Passwords don't match" });
          return;
        }
        setFields({});
        setError(null);
        startTransition(async () => {
          const res = await action({ token, password, name: askName ? String(fd.get("name") ?? "") : undefined });
          if (res.ok) {
            router.replace(redirectTo);
            router.refresh();
          } else {
            setError(res.error);
            setFields(res.fields ?? {});
          }
        });
      }}
    >
      {error && <Notice tone="danger">{error}</Notice>}
      {askName && (
        <Field label="Your name" htmlFor="name" error={fields.name}>
          <Input id="name" name="name" required defaultValue={defaultName} autoComplete="name" />
        </Field>
      )}
      <Field label="New password" htmlFor="password" hint="At least 10 characters with upper case, lower case and a number." error={fields.password}>
        <PasswordInput id="password" name="password" autoComplete="new-password" invalid={!!fields.password} />
      </Field>
      <Field label="Confirm password" htmlFor="confirm" error={fields.confirm}>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" invalid={!!fields.confirm} />
      </Field>
      <Button type="submit" size="lg" loading={pending} className="w-full">
        {submitLabel}
      </Button>
    </form>
  );
}