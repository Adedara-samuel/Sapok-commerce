import { CheckCircle2, ShieldCheck } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, CardBody, CardHeader, Notice, PageHeader } from "@/components/ui/primitives";
import { CopyField, PaystackForm } from "./form";

export type PaymentsData = { publicKey: string; hasSecret: boolean; secretKeyLast4: string | null; isEnabled: boolean; isTestMode: boolean; verifiedAt: Date | string | null } | null;

export function PaymentsView({ cfg, webhookUrl, encryptionReady, canEdit, demoNote }: { cfg: PaymentsData; webhookUrl: string; encryptionReady: boolean; canEdit: boolean; demoNote?: string }) {
  const connected = Boolean(cfg?.hasSecret);
  return (
    <>
      <PageHeader
        title="Oja Pay"
        description="Customer payments go straight into your own Paystack account. SAPOK never holds your sales money."
        meta={connected ? <Badge tone={cfg?.isEnabled ? "success" : "warning"} dot>{cfg?.isEnabled ? (cfg.isTestMode ? "Connected · test mode" : "Connected · live") : "Paused"}</Badge> : <Badge tone="warning" dot>Not connected</Badge>}
      />
      {demoNote && (
        <Notice tone="info" title="Demo mode" className="mb-6">
          {demoNote}
        </Notice>
      )}
      {!encryptionReady && (
        <Notice tone="danger" title="Secure key storage isn't configured" className="mb-6">
          The server is missing ENCRYPTION_KEY, so payment keys can&apos;t be saved yet. Contact SAPOK support.
        </Notice>
      )}
      {cfg?.isTestMode && connected && (
        <Notice tone="warning" title="You're using test keys" className="mb-6">
          Checkout works with Paystack test cards only. Switch to your live keys before announcing your store.
        </Notice>
      )}
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader title="Paystack account" description="Find your keys in the Paystack dashboard under Settings → API Keys & Webhooks." />
          <CardBody>
            {canEdit ? (
              <PaystackForm initial={{ publicKey: cfg?.publicKey ?? "", hasSecret: connected, secretKeyLast4: cfg?.secretKeyLast4 ?? null, isEnabled: cfg?.isEnabled ?? true }} />
            ) : (
              <p className="text-sm text-muted">Renew your subscription to change payment settings.</p>
            )}
            {cfg?.verifiedAt && (
              <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
                <CheckCircle2 className="size-3.5 text-success" /> Key last verified with Paystack {formatDateTime(cfg.verifiedAt)}
              </p>
            )}
          </CardBody>
        </Card>
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Webhook URL" description="Paste this into Paystack → Settings → API Keys & Webhooks → Webhook URL. It confirms payments even if a customer closes their browser." />
            <CardBody>
              <CopyField value={webhookUrl} label="Webhook URL" />
            </CardBody>
          </Card>
          <Card>
            <CardBody className="flex gap-3 text-sm text-ink-2">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand" />
              <div>
                <div className="font-medium text-ink">How we protect your keys</div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[13px]">
                  <li>Your secret key is checked with Paystack, then encrypted (AES-256) before it&apos;s stored.</li>
                  <li>It&apos;s never shown again, never sent to browsers, and SAPOK staff can&apos;t read it.</li>
                  <li>Every payment is verified with Paystack on our server before an order is confirmed.</li>
                </ul>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
