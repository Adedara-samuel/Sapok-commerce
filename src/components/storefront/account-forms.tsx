"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog as D } from "radix-ui";
import { Eye, EyeOff, LogOut, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { AddressData } from "@/lib/storefront/types";
import { cn } from "@/lib/utils";
import { useStore } from "./provider";
import { AddressForm } from "./address-form";
import { StoreConfirm } from "./confirm";

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="sf-label">{label}</span>
      {children}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </label>
  );
}

function Password({ value, onChange, auto, invalid }: { value: string; onChange: (v: string) => void; auto: string; invalid?: boolean }) {
  const [show, setShow] = React.useState(false);
  return (
    <div className="relative">
      <input className="sf-input pr-11" type={show ? "text" : "password"} autoComplete={auto} value={value} onChange={(e) => onChange(e.target.value)} required aria-invalid={invalid || undefined} />
      <button type="button" onClick={() => setShow((s) => !s)} className="sf-muted absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center" aria-label={show ? "Hide password" : "Show password"}>
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

/** Only same-store relative paths are accepted as a post-login destination. */
function safeNext(next: string | null) {
  return next && /^\/[a-zA-Z0-9\-_/]*$/.test(next) && !next.startsWith("//") ? next : "/account";
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5 shrink-0" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

const GOOGLE_BTN = "flex h-12 w-full items-center justify-center gap-3 rounded-[var(--s-radius-btn)] border bg-white px-4 text-[15px] font-medium text-[#1f1f1f] shadow-sm transition hover:bg-[#f8f9fa] hover:shadow";

/**
 * Demo only: a simulated Google account chooser. Nothing is sent to Google. The
 * demo's register action simply signs you in as the sample shopper.
 */
function DemoGoogleButton({ next }: { next: string | null }) {
  const { actions, site, href, refreshCart } = useStore();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const pick = async () => {
    setBusy(true);
    const r = await actions.register(site, { name: "Chioma Nwosu", email: "demo-google@example.com", password: "demo-google" });
    setBusy(false);
    if (!r.ok) return void toast.error(r.error);
    setOpen(false);
    toast.success("Signed in with Google (demo)");
    await refreshCart();
    router.replace(href(safeNext(next)));
    router.refresh();
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={GOOGLE_BTN} style={{ borderColor: "#dadce0" }}>
        <GoogleMark />
        Continue with Google
      </button>
      <D.Root open={open} onOpenChange={setOpen}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-fade-in" />
          <D.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 text-[#1f1f1f] shadow-2xl data-[state=open]:animate-slide-up">
            <div className="flex items-center gap-2">
              <GoogleMark />
              <span className="text-sm">Sign in with Google</span>
            </div>
            <D.Title className="mt-4 text-xl font-normal">Choose an account</D.Title>
            <D.Description className="mt-1 text-sm text-[#5f6368]">Demo preview: nothing is sent to Google. On a live store on the Business plan, shoppers see Google&apos;s real sign-in here.</D.Description>
            <button type="button" disabled={busy} onClick={pick} className="mt-5 flex w-full items-center gap-3 rounded-lg border border-[#dadce0] px-3 py-3 text-left transition hover:bg-[#f8f9fa] disabled:opacity-60">
              <span className="grid size-9 place-items-center rounded-full bg-[#7b1fa2] text-sm font-semibold text-white">C</span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">Chioma Nwosu</span>
                <span className="block truncate text-xs text-[#5f6368]">Demo shopper account</span>
              </span>
              {busy && <span className="ml-auto text-xs text-[#5f6368]">Signing in…</span>}
            </button>
            <D.Close className="mt-4 w-full rounded-full py-2 text-sm font-medium text-[#1a73e8] hover:bg-[#f1f6fe]">Cancel</D.Close>
          </D.Content>
        </D.Portal>
      </D.Root>
    </>
  );
}

/** "Continue with Google": shoppers only, on Business plans and up. Simulated in the demo. */
export function GoogleButton({ next }: { next: string | null }) {
  const { googleStartUrl, googleDemo } = useStore();
  const [going, setGoing] = React.useState(false);
  if (googleDemo) return <DemoGoogleButton next={next} />;
  if (!googleStartUrl) return null;
  const url = `${googleStartUrl}&next=${encodeURIComponent(safeNext(next))}`;
  return (
    <a
      href={url}
      onClick={() => setGoing(true)}
      aria-busy={going}
      className={GOOGLE_BTN}
      style={{ borderColor: "#dadce0" }}
    >
      <GoogleMark />
      {going ? "Redirecting to Google…" : "Continue with Google"}
    </a>
  );
}

export function AuthForms({ next, initialTab = "login", initialError = null }: { next: string | null; initialTab?: "login" | "register"; initialError?: string | null }) {
  const { actions, site, href, refreshCart, storeName, googleStartUrl, googleDemo } = useStore();
  const router = useRouter();
  const [tab, setTab] = React.useState(initialTab);
  const [pending, start] = React.useTransition();
  const [error, setError] = React.useState<string | null>(initialError);
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const [f, setF] = React.useState({ name: "", email: "", phone: "", password: "", marketingOptIn: false });
  const done = async () => {
    await refreshCart();
    router.replace(href(safeNext(next)));
    router.refresh();
  };
  return (
    <div className="w-full">
      <div className="mb-6 grid grid-cols-2 gap-1 rounded-[var(--s-radius-btn)] p-1" style={{ background: "color-mix(in oklab, var(--s-text) 6%, var(--s-surface))" }} role="tablist" aria-label="Account">
        {(["login", "register"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => {
              setTab(t);
              setError(null);
              setFields({});
            }}
            className={cn("h-10 rounded-[calc(var(--s-radius-btn)-2px)] text-sm font-semibold transition", tab === t ? "shadow-sm" : "sf-muted hover:opacity-80")}
            style={tab === t ? { background: "var(--s-bg)", color: "var(--s-text)" } : undefined}
          >
            {t === "login" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>
      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
          {error}
        </div>
      )}
      {(googleStartUrl || googleDemo) && (
        <>
          <GoogleButton next={next} />
          <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wider sf-muted">
            <span className="h-px flex-1" style={{ background: "var(--s-border)" }} />
            or {tab === "login" ? "sign in" : "sign up"} with email
            <span className="h-px flex-1" style={{ background: "var(--s-border)" }} />
          </div>
        </>
      )}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          start(async () => {
            const r = tab === "login" ? await actions.login(site, { email: f.email, password: f.password }) : await actions.register(site, f);
            if (r.ok) await done();
            else {
              setError(r.error);
              setFields(r.fields ?? {});
            }
          });
        }}
      >
        {tab === "register" && (
          <Field label="Full name" error={fields.name}>
            <input className="sf-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" required />
          </Field>
        )}
        <Field label="Email" error={fields.email}>
          <input className="sf-input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" required />
        </Field>
        {tab === "register" && (
          <Field label="Phone (optional)" error={fields.phone}>
            <input className="sf-input" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} autoComplete="tel" />
          </Field>
        )}
        <Field label="Password" error={fields.password}>
          <Password value={f.password} onChange={(v) => setF({ ...f, password: v })} auto={tab === "login" ? "current-password" : "new-password"} invalid={!!fields.password} />
        </Field>
        {tab === "register" && <p className="sf-muted -mt-2 text-xs">At least 10 characters with upper case, lower case and a number.</p>}
        {tab === "register" && (
          <label className="flex items-start gap-2.5 text-sm">
            <button type="button" role="checkbox" aria-checked={f.marketingOptIn} onClick={() => setF({ ...f, marketingOptIn: !f.marketingOptIn })} className="mt-0.5 grid size-5 shrink-0 place-items-center rounded border sf-border text-xs" style={f.marketingOptIn ? { background: "var(--s-primary)", borderColor: "var(--s-primary)", color: "var(--s-primary-text)" } : undefined}>
              {f.marketingOptIn && "✓"}
            </button>
            Send me news and offers from {storeName}
          </label>
        )}
        <button className="sf-btn mt-1 h-12 w-full" disabled={pending}>
          {pending ? "Please wait…" : tab === "login" ? "Sign in" : "Create account"}
        </button>
        {tab === "login" && (
          <Link href={href("/account/forgot-password")} className="text-center text-sm underline underline-offset-4">
            Forgot your password?
          </Link>
        )}
      </form>
    </div>
  );
}

export function ForgotForm() {
  const { actions, site } = useStore();
  const [email, setEmail] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const [pending, start] = React.useTransition();
  if (sent) return <p className="text-center">If an account exists for {email}, we&apos;ve emailed a link to reset your password. It expires in 1 hour.</p>;
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await actions.requestReset(site, email);
          if (r.ok) setSent(true);
          else toast.error(r.error);
        });
      }}
    >
      <Field label="Email">
        <input className="sf-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </Field>
      <button className="sf-btn w-full" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const { actions, href } = useStore();
  const router = useRouter();
  const [pw, setPw] = React.useState("");
  const [pw2, setPw2] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (pw !== pw2) return setError("Passwords don't match");
        start(async () => {
          const r = await actions.resetPassword({ token, password: pw });
          if (r.ok) {
            toast.success("Password updated. Please sign in.");
            router.replace(href("/account/login"));
          } else setError(r.fields?.password ?? r.error);
        });
      }}
    >
      {error && <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <Field label="New password">
        <Password value={pw} onChange={setPw} auto="new-password" />
      </Field>
      <Field label="Confirm password">
        <Password value={pw2} onChange={setPw2} auto="new-password" />
      </Field>
      <p className="sf-muted -mt-2 text-xs">At least 10 characters with upper case, lower case and a number.</p>
      <button className="sf-btn w-full" disabled={pending}>{pending ? "Saving…" : "Set new password"}</button>
    </form>
  );
}

export function SignOutButton() {
  const { actions, href, refreshCart } = useStore();
  const router = useRouter();
  const [pending, start] = React.useTransition();
  return (
    <button
      className="sf-btn sf-btn-outline sf-btn-sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await actions.logout();
          await refreshCart();
          router.replace(href("/"));
          router.refresh();
        })
      }
    >
      <LogOut className="size-4" /> Sign out
    </button>
  );
}

export function AddressBook({ addresses, defaultName }: { addresses: AddressData[]; defaultName: string }) {
  const { actions, site } = useStore();
  const router = useRouter();
  const [editing, setEditing] = React.useState<string | "new" | null>(addresses.length ? null : "new");
  return (
    <div className="flex flex-col gap-4">
      {addresses.map((a) =>
        editing === a.id ? (
          <div key={a.id} className="border p-5 sf-border sf-radius sf-surface">
            <AddressForm address={a} onSaved={() => { setEditing(null); router.refresh(); }} onCancel={() => setEditing(null)} />
          </div>
        ) : (
          <div key={a.id} className="flex items-start justify-between gap-4 border p-5 sf-border sf-radius">
            <div className="text-sm">
              <div className="font-semibold">
                {a.recipient} {a.label && <span className="sf-muted font-normal">· {a.label}</span>} {a.isDefault && <span className="ml-1 rounded px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: "var(--s-primary)", color: "var(--s-primary-text)" }}>Default</span>}
              </div>
              <div className="sf-muted mt-1">
                {a.line1}
                {a.line2 ? `, ${a.line2}` : ""}
                <br />
                {[a.area, a.city, a.state].filter(Boolean).join(", ")}
                <br />
                {a.phone}
              </div>
            </div>
            <div className="flex gap-1">
              <button className="grid size-9 place-items-center" aria-label="Edit address" onClick={() => setEditing(a.id)}>
                <Pencil className="size-4" />
              </button>
              <StoreConfirm
                trigger={
                  <button className="grid size-9 place-items-center text-red-600" aria-label="Delete address">
                    <Trash2 className="size-4" />
                  </button>
                }
                title="Delete this address?"
                confirmLabel="Delete"
                onConfirm={async () => {
                  const r = await actions.deleteAddress(site, a.id);
                  if (r.ok) router.refresh();
                  else toast.error(r.error);
                }}
              />
            </div>
          </div>
        ),
      )}
      {editing === "new" ? (
        <div className="border p-5 sf-border sf-radius sf-surface">
          <AddressForm defaultName={defaultName} onSaved={() => { setEditing(null); router.refresh(); }} onCancel={addresses.length ? () => setEditing(null) : undefined} />
        </div>
      ) : (
        <button className="sf-btn sf-btn-outline self-start" onClick={() => setEditing("new")}>
          Add an address
        </button>
      )}
    </div>
  );
}
