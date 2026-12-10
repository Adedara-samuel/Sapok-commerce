"use client";

import Link from "next/link";
import { Switch } from "@/components/ui/form";
import { Badge, Card, CardBody, CardHeader } from "@/components/ui/primitives";
import { useAction } from "@/components/app/use-action";
import { useVendorKit } from "@/components/app/vendor-kit";

export type WaLogRow = { id: string; recipient: string; template: string; status: "QUEUED" | "SENT" | "FAILED" | "SKIPPED"; error: string | null; at: string; read: boolean };

const TEMPLATE_LABEL: Record<string, string> = {
  oja_order_confirmed: "Payment confirmed",
  oja_order_dispatched: "Out for delivery",
  oja_order_delivered: "Delivered",
  oja_plan_renewal: "Plan renewal",
};

const STATUS = {
  SENT: { tone: "success", label: "Sent" },
  QUEUED: { tone: "info", label: "Sending" },
  FAILED: { tone: "danger", label: "Failed" },
  SKIPPED: { tone: "neutral", label: "Skipped" },
} as const;

/** Masks the middle of a number: 234803•••4567 (shoppers' numbers aren't shown in full). */
const mask = (n: string) => (n.length > 7 ? `${n.slice(0, 6)}•••${n.slice(-4)}` : n);

export function WhatsappCard({ comingSoon, enabled, planIncludes, platformReady, canEdit, canBill, log }: { comingSoon: boolean; enabled: boolean; planIncludes: boolean; platformReady: boolean; canEdit: boolean; canBill: boolean; log: WaLogRow[] }) {
  const { actions, base } = useVendorKit();
  const { run, pending } = useAction(actions.setWhatsappUpdatesAction);
  const on = enabled && planIncludes;
  if (comingSoon) {
    return (
      <Card>
        <CardHeader
          title="WhatsApp order updates"
          description="Shoppers will get WhatsApp messages when their order is paid, dispatched and delivered."
          actions={<Badge tone="info">Coming soon</Badge>}
        />
        <CardBody className="text-sm">
          <p className="text-muted">We&apos;re putting the finishing touches on Oja&apos;s WhatsApp updates. They&apos;ll arrive on the Business plan and up. We&apos;ll let you know when they&apos;re ready.</p>
        </CardBody>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader
        title="WhatsApp order updates"
        description="Shoppers who tick the box at checkout get WhatsApp messages when their order is paid, dispatched and delivered."
        actions={<Switch checked={on} disabled={!canEdit || !planIncludes || pending} onCheckedChange={(v) => run(v)} aria-label="WhatsApp order updates" />}
      />
      <CardBody className="flex flex-col gap-3 text-sm">
        {!planIncludes ? (
          <p className="text-muted">
            Included from the Business plan.{" "}
            {canBill && (
              <Link href={`${base}/billing`} className="font-medium text-brand hover:underline">
                See plans
              </Link>
            )}
          </p>
        ) : !platformReady ? (
          <p className="text-muted">Oja&apos;s WhatsApp line is being connected. Your setting is saved and messages start automatically once it&apos;s live.</p>
        ) : (
          <p className="text-muted">{on ? "On: the checkout shows the WhatsApp opt-in." : "Off: shoppers aren't offered WhatsApp updates."} Shoppers can reply STOP at any time.</p>
        )}
        {log.length > 0 && (
          <div>
            <div className="eyebrow mb-2">Recent messages</div>
            <ul className="divide-y divide-line rounded-lg border border-line">
              {log.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium text-ink">{TEMPLATE_LABEL[r.template] ?? r.template}</span>
                    <span className="block truncate text-xs text-muted" title={r.error ?? undefined}>
                      {mask(r.recipient)} · {r.at}
                      {r.error && r.status !== "SENT" ? ` · ${r.error}` : ""}
                    </span>
                  </span>
                  <Badge tone={STATUS[r.status].tone}>{r.read ? "Read" : STATUS[r.status].label}</Badge>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
