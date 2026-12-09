"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, Lock, Mail, ShieldCheck, ShoppingBag, Star, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/server/http";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Notice } from "@/components/ui/primitives";
import { OjaLogo, OjaMark, OjaWordmark } from "./brand";
import { MarketScene } from "./market-scene";
import { ThemeToggle } from "./shell";

/** Illustrative "market moments" floating on the brand panel (decorative; not real data). */
const MOMENTS = [
  { icon: ShoppingBag, title: "New order", text: "2 items · Lekki, Lagos", tone: "bg-white text-[#0e1512]", pos: "left-[2%] -top-[4%]", delay: "0s" },
  { icon: Wallet, title: "Payment received", text: "Straight to your Paystack", tone: "bg-white text-[#0e1512]", pos: "right-[2%] top-[38%]", delay: "1.2s" },
  { icon: Star, title: "★★★★★ review", text: "“Fast delivery, lovely quality”", tone: "bg-white text-[#0e1512]", pos: "left-[6%] -bottom-[6%]", delay: "2.4s" },
];

function BrandPanel({ admin }: { admin: boolean }) {
  return (
    <aside className="relative hidden overflow-hidden bg-[#06221c] text-white lg:flex lg:flex-col lg:justify-between lg:p-12" aria-hidden>
      <div className="oja-orb absolute -right-40 -top-40 size-[34rem] rounded-full bg-[radial-gradient(circle,#14b8a6_0%,transparent_65%)] opacity-60" />
      <div className="oja-orb absolute -bottom-48 -left-32 size-[30rem] rounded-full bg-[radial-gradient(circle,#f97316_0%,transparent_68%)] opacity-35 [animation-delay:-6s]" />
      <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]" />

      <div className="relative flex items-center gap-2.5">
        <span className="grid size-10 place-items-center rounded-xl bg-white">
          <OjaMark className="size-7" />
        </span>
        <OjaWordmark className="h-[26px] text-white" />
        <span className="mt-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-200/80">{admin ? "HQ" : "by SAPOK"}</span>
      </div>

      {!admin && (
        <div className="relative h-[46%]">
          <MarketScene className="absolute left-1/2 top-1/2 h-full max-h-[380px] w-auto -translate-x-1/2 -translate-y-1/2 opacity-95" />
          {MOMENTS.map((m) => (
            <div key={m.title} className={cn("oja-float absolute flex items-center gap-3 rounded-2xl px-4 py-3 shadow-2xl shadow-black/30", m.tone, m.pos)} style={{ animationDelay: m.delay }}>
              <span className="grid size-9 place-items-center rounded-xl bg-[#e3f5f0] text-[#0a8f74]">
                <m.icon className="size-4.5" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{m.title}</span>
                <span className="block text-xs text-[#6a7570]">{m.text}</span>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="relative max-w-md">
        <h2 className="font-display text-4xl font-bold leading-[1.08] tracking-tight">
          {admin ? (
            <>Oja HQ.<br /><span className="text-teal-300">Staff only.</span></>
          ) : (
            <>Your market,<br /><span className="bg-gradient-to-r from-teal-300 to-amber-300 bg-clip-text text-transparent">open all day.</span></>
          )}
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-teal-50/75">
          {admin ? "Platform administration for SAPOK TECH staff. Every action here is recorded in the audit log." : "Sell online with your own beautiful store. Payments go straight to your account, deliveries stay on track and customers keep coming back."}
        </p>
        {!admin && (
          <ul className="mt-6 grid gap-2.5 text-sm text-teal-50/85">
            {["Payments into your own Paystack", "Delivery zones, riders and tracking", "30+ templates, from classic to marketplace"].map((t) => (
              <li key={t} className="flex items-center gap-2.5">
                <span className="grid size-5 place-items-center rounded-full bg-teal-400/20 text-teal-300">
                  <Check className="size-3" strokeWidth={3} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

export function AuthLayout({ title, description, children, footer, suffix }: { title: string; description?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; suffix?: string }) {
  const admin = suffix === "HQ";
  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <BrandPanel admin={admin} />
      <div className="relative flex min-h-dvh flex-col">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-64 opacity-60 [background:radial-gradient(60%_100%_at_50%_0%,var(--brand-glow),transparent)] lg:opacity-25" />
        <header className="relative flex h-16 items-center justify-between px-5 sm:px-8">
          <Link href="/" className="lg:invisible" aria-label="Oja home">
            <OjaLogo suffix={suffix} />
          </Link>
          <ThemeToggle />
        </header>
        <main className="relative flex flex-1 items-start justify-center px-4 pb-16 pt-4 sm:items-center sm:pt-0">
          <div className="oja-rise w-full max-w-[420px]">
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-lg sm:p-8">
              <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{title}</h1>
              {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
              <div className="mt-6">{children}</div>
            </div>
            {footer && <div className="mt-5 text-center text-sm text-muted">{footer}</div>}
            <p className="mt-8 flex items-center justify-center gap-1.5 text-xs text-faint">
              <ShieldCheck className="size-3.5" /> Protected sign-in · Oja by <a href="https://sapoktech.xyz" target="_blank" rel="noopener noreferrer" className="font-medium hover:text-brand hover:underline">SAPOK TECH</a>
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
