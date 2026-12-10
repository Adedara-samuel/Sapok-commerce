import { CreditCard } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { TXN_STATUS, statusOf } from "@/lib/status";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, CardBody, CardHeader, KeyValue, Notice, PageHeader } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { PlanPicker, type PlanCard } from "./checkout";

export type BillingData = {
  summary: { label: string; value: React.ReactNode }[];
  usage: { label: string; used: number; max: number | null; limitLabel: string }[];
  plans: PlanCard[];
  txns: { id: string; at: Date | string; plan: string; periodNote: string | null; status: string; failureReason: string | null; receiptNumber: string | null; amountMinor: number; currency: string }[];
};

export function BillingView({ data, paymentsReady, notice }: { data: BillingData; paymentsReady: boolean; notice?: { title: string; body: string } }) {
  return (
    <>
      <PageHeader title="Oja Plans" description="Your Oja subscription. Payments are processed securely by Paystack." />
      {notice && (
        <Notice tone="info" title={notice.title} className="mb-6">
          {notice.body}
        </Notice>
      )}
      {!paymentsReady && !notice && (
        <Notice tone="warning" title="Online subscription payments aren't available right now" className="mb-6">
          Contact SAPOK support to renew or change your plan.
        </Notice>
      )}
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader title="Current subscription" />
          <CardBody>
            <KeyValue items={data.summary} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Usage" />
          <CardBody className="flex flex-col gap-4 text-sm">
            {data.usage.map((u) => {
              const pct = u.max ? Math.min(100, Math.round((u.used / Math.max(u.max, 1)) * 100)) : 0;
              return (
                <div key={u.label}>
                  <div className="flex justify-between">
                    <span className="text-ink-2">{u.label}</span>
                    <span className="tabular font-medium text-ink">
                      {u.used.toLocaleString()} / {u.limitLabel}
                    </span>
                  </div>
                  {u.max != null && (
                    <div className="mt-1.5 h-1.5 rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${u.label} used`}>
                      <div className={`h-full rounded-full ${pct >= 90 ? "bg-danger-strong" : "bg-brand"}`} style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </div>
              );
            })}
          </CardBody>
        </Card>
      </div>

      <section className="mt-8">
        <h2 className="mb-4 font-display text-lg font-semibold text-ink">Plans</h2>
        <PlanPicker plans={data.plans} paymentsReady={paymentsReady} />
      </section>

      <Card className="mt-8">
        <CardHeader title="Payment history" />
        {data.txns.length === 0 ? (
          <CardBody className="flex items-center gap-2 text-sm text-muted">
            <CreditCard className="size-4" /> No payments yet.
          </CardBody>
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Date</TH>
                <TH>Plan</TH>
                <TH>Status</TH>
                <TH>Receipt</TH>
                <TH className="text-right">Amount</TH>
              </tr>
            </THead>
            <tbody>
              {data.txns.map((x) => {
                const s = statusOf(TXN_STATUS, x.status);
                return (
                  <TR key={x.id}>
                    <TD className="whitespace-nowrap text-muted">{formatDateTime(x.at)}</TD>
                    <TD>
                      {x.plan}
                      {x.periodNote && <div className="text-xs text-muted">{x.periodNote}</div>}
                    </TD>
                    <TD>
                      <Badge tone={s.tone}>{s.label}</Badge>
                      {x.failureReason && <div className="text-xs text-muted">{x.failureReason}</div>}
                    </TD>
                    <TD className="font-mono text-xs">{x.receiptNumber ?? "—"}</TD>
                    <TD className="tabular text-right font-medium">{formatMoney(x.amountMinor, x.currency)}</TD>
                  </TR>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
