"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import type { ActionResult } from "@/server/http";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Notice } from "@/components/ui/primitives";
import { SapokLogo } from "./brand";
import { ThemeToggle } from "./shell";

export function AuthLayout({ title, description, children, footer, suffix }: { title: string; description?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; suffix?: string }) {
  return (
    <div className="relative flex min-h-dvh flex-col bg-canvas">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-72 opacity-70 [background:radial-gradient(60%_100%_at_50%_0%,var(--brand-glow),transparent)]"
      />
      <header className="relative flex h-16 items-center justify-between px-5 sm:px-8">
        <Link href="/">
          <SapokLogo suffix={suffix} />
        </Link>
        <ThemeToggle />
      </header>
      <main className="relative flex flex-1 items-start justify-center px-4 pb-16 pt-6 sm:items-center sm:pt-0">
        <div className="w-full max-w-[400px]">
          <div className="rounded-xl border border-line bg-surface p-6 shadow-md sm:p-8">
            <h1 className="font-display text-xl font-semibold tracking-tight text-ink">{title}</h1>
            {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
            <div className="mt-6">{children}</div>
          </div>
          {footer && <div className="mt-5 text-center text-sm text-muted">{footer}</div>}
        </div>
      </main>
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
