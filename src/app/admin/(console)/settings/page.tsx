import { CheckCircle2, CircleDashed } from "lucide-react";
import { requirePlatformUser } from "@/server/auth/platform";
import { getPlatformSettings } from "@/server/platform/settings";
import { env, integrations } from "@/server/env";
import { Card, CardBody, CardHeader, KeyValue, PageHeader } from "@/components/ui/primitives";
import { SettingsForm } from "./form";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requirePlatformUser(["SUPER_ADMIN"]);
  const [settings, i] = await Promise.all([getPlatformSettings(), Promise.resolve(integrations())]);
  const e = env();
  const items: { label: string; ok: boolean; detail: string }[] = [
    { label: "Paystack (subscriptions)", ok: i.paystackPlatform, detail: "PAYSTACK_SECRET_KEY, PAYSTACK_PUBLIC_KEY" },
    { label: "Secret encryption", ok: i.encryption, detail: "ENCRYPTION_KEY (needed to store vendor Paystack keys)" },
    { label: "Email (SMTP)", ok: i.email, detail: "SMTP_HOST, SMTP_USER, SMTP_PASSWORD" },
    { label: "Cloudinary media", ok: i.cloudinary, detail: "CLOUDINARY_CLOUD_NAME, _API_KEY, _API_SECRET" },
    { label: "WhatsApp (Meta Cloud API)", ok: i.whatsapp, detail: "WHATSAPP_PROVIDER=meta, WHATSAPP_API_TOKEN, WHATSAPP_PHONE_NUMBER_ID (+ turn on WhatsApp notifications below). Guide: docs/WHATSAPP.md" },
    { label: "Redis (KV)", ok: i.redis, detail: "KV_REST_API_URL, KV_REST_API_TOKEN (shared rate limits and demo sandboxes; required on Vercel)" },
    { label: "Background jobs", ok: i.jobs, detail: "CRON_SECRET (Vercel Cron) or JOBS_SECRET" },
    { label: "Google sign-in", ok: i.google, detail: "GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (shoppers, Business plan and up)" },
  ];
  return (
    <>
      <PageHeader title="Platform settings" description="Business rules for Oja. Secrets live only in server environment variables and are never shown here." />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <SettingsForm initial={settings} />
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Integrations" description="Set in the server environment." />
            <ul className="divide-y divide-line">
              {items.map((it) => (
                <li key={it.label} className="flex items-start gap-3 px-5 py-3">
                  {it.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> : <CircleDashed className="mt-0.5 size-4 shrink-0 text-faint" aria-hidden />}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-ink">
                      {it.label} <span className="sr-only">{it.ok ? "configured" : "not configured"}</span>
                    </div>
                    <div className="text-xs text-muted">{it.ok ? "Configured" : `Not configured · ${it.detail}`}</div>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Domains" />
            <CardBody>
              <KeyValue
                className="sm:grid-cols-[110px_1fr]"
                items={[
                  { label: "Root domain", value: <span className="font-mono text-xs">{e.ROOT_DOMAIN}</span> },
                  { label: "Store pattern", value: <span className="font-mono text-xs">&lt;store&gt;.{e.ROOT_DOMAIN}</span> },
                  { label: "App URL", value: <span className="font-mono text-xs">{e.APP_URL}</span> },
                  { label: "Demo", value: e.DEMO_ENABLED === "true" ? <span className="font-mono text-xs">{e.DEMO_HOST || `${e.APP_URL}/demo`}</span> : "Disabled" },
                ]}
              />
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
