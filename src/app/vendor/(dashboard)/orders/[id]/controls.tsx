"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Checkbox, Field, Input, MoneyInput, Select, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/primitives";
import { useAction } from "@/components/app/use-action";
import { ACTION_LABEL, ORDER_STATUS_LABEL, REASON_REQUIRED, type OrderStatusKey } from "@/lib/order-status";
import { formatMoney } from "@/lib/money";
import { useVendorActions } from "@/components/app/vendor-kit";

type Rider = { id: string; name: string; phone: string };
type Transitionable = Exclude<OrderStatusKey, "PENDING_PAYMENT">;

const DANGER: OrderStatusKey[] = ["CANCELLED", "REJECTED", "RETURNED"];

export function TransitionButtons({
  orderId,
  allowed,
  riders,
  paid,
  orderNumber,
}: {
  orderId: string;
  allowed: OrderStatusKey[];
  riders: Rider[];
  paid: boolean;
  orderNumber: string;
}) {
  const primary = allowed.filter((s) => !DANGER.includes(s));
  const danger = allowed.filter((s) => DANGER.includes(s));
  return (
    <div className="flex flex-wrap gap-2">
      {primary.map((to, i) => (
        <TransitionDialog key={to} orderId={orderId} to={to as Transitionable} riders={riders} paid={paid} orderNumber={orderNumber} variant={i === 0 ? "primary" : "secondary"} />
      ))}
      {danger.map((to) => (
        <TransitionDialog key={to} orderId={orderId} to={to as Transitionable} riders={riders} paid={paid} orderNumber={orderNumber} variant="danger" />
      ))}
    </div>
  );
}

function TransitionDialog({ orderId, to, riders, paid, orderNumber, variant }: { orderId: string; to: Transitionable; riders: Rider[]; paid: boolean; orderNumber: string; variant: "primary" | "secondary" | "danger" }) {
  const [open, setOpen] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [riderId, setRiderId] = React.useState("");
  const [carrier, setCarrier] = React.useState("");
  const [trackingRef, setTrackingRef] = React.useState("");
  const [receivedBy, setReceivedBy] = React.useState("");
  const [restock, setRestock] = React.useState(true);
  const { run, pending, fields } = useAction(useVendorActions().transitionOrderAction, { onSuccess: () => setOpen(false) });
  const needsReason = REASON_REQUIRED.includes(to);
  const label = ACTION_LABEL[to] ?? ORDER_STATUS_LABEL[to];

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setNote(""); }}>
      <DialogTrigger asChild>
        <Button variant={variant === "danger" ? "secondary" : variant} className={variant === "danger" ? "text-danger-strong" : undefined}>
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent
        size="sm"
        title={`${label}: ${orderNumber}`}
        description={
          to === "DISPATCHED"
            ? "The customer is emailed that their order is on the way."
            : to === "DELIVERED"
              ? "Marks the order complete and notifies the customer."
              : to === "CANCELLED" || to === "REJECTED"
                ? "The customer is notified with your reason."
                : `The order will move to “${ORDER_STATUS_LABEL[to]}”.`
        }
        footer={
          <>
            <DialogClose asChild>
              <Button variant="secondary">Back</Button>
            </DialogClose>
            <Button
              variant={variant === "danger" ? "danger" : "primary"}
              loading={pending}
              disabled={needsReason && !note.trim()}
              onClick={() =>
                run({
                  orderId,
                  to,
                  note: note.trim(),
                  riderId: riderId || null,
                  carrier,
                  trackingRef,
                  receivedBy,
                  restock,
                })
              }
            >
              {label}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {to === "DISPATCHED" && (
            <>
              <Field label="Rider" htmlFor="t-rider" hint={riders.length ? undefined : "Add riders on the Delivery page, or enter a courier below."}>
                <Select id="t-rider" value={riderId} onChange={(e) => setRiderId(e.target.value)}>
                  <option value="">No rider (external courier)</option>
                  {riders.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} · {r.phone}
                    </option>
                  ))}
                </Select>
              </Field>
              {!riderId && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Courier" htmlFor="t-carrier">
                    <Input id="t-carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="e.g. GIG Logistics" />
                  </Field>
                  <Field label="Tracking reference" htmlFor="t-ref">
                    <Input id="t-ref" value={trackingRef} onChange={(e) => setTrackingRef(e.target.value)} />
                  </Field>
                </div>
              )}
            </>
          )}
          {to === "DELIVERED" && (
            <Field label="Received by" htmlFor="t-recv" hint="Optional">
              <Input id="t-recv" value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} />
            </Field>
          )}
          {(needsReason || !["DISPATCHED", "DELIVERED"].includes(to)) && (
            <Field label={needsReason ? "Reason" : "Note"} htmlFor="t-note" required={needsReason} error={fields.note} hint={needsReason ? "Shared with the customer." : "Optional. Shared with the customer."}>
              <Textarea id="t-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="min-h-[72px]" />
            </Field>
          )}
          {paid && DANGER.includes(to) && (
            <>
              <label className="flex items-center gap-2.5 text-sm text-ink">
                <Checkbox checked={restock} onCheckedChange={(v) => setRestock(v === true)} /> Return items to stock
              </label>
              <Notice tone="warning">This order was paid. Changing its status doesn&apos;t refund the customer. Issue a refund separately.</Notice>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function RefundDialog({ orderId, refundableMinor, currency, hasOnlinePayment }: { orderId: string; refundableMinor: number; currency: string; hasOnlinePayment: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [amount, setAmount] = React.useState<number | null>(refundableMinor);
  const [reason, setReason] = React.useState("");
  const [restock, setRestock] = React.useState(false);
  const [method, setMethod] = React.useState<"gateway" | "manual">(hasOnlinePayment ? "gateway" : "manual");
  const { run, pending, fields } = useAction(useVendorActions().refundOrderAction, { onSuccess: () => setOpen(false) });
  const invalid = !amount || amount <= 0 || amount > refundableMinor || reason.trim().length < 3;

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setAmount(refundableMinor); setReason(""); } }}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <RotateCcw /> Refund
        </Button>
      </DialogTrigger>
      <DialogContent
        size="sm"
        title="Issue a refund"
        description={`Up to ${formatMoney(refundableMinor, currency)} can be refunded.`}
        footer={
          <>
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button variant="danger" loading={pending} disabled={invalid} onClick={() => run({ orderId, amountMinor: amount ?? 0, reason, restock, method })}>
              Refund {amount ? formatMoney(amount, currency) : ""}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Amount" htmlFor="r-amt" error={fields.amountMinor ?? (amount && amount > refundableMinor ? "More than the refundable amount" : undefined)}>
            <MoneyInput id="r-amt" value={amount} onChange={setAmount} currency={currency} />
          </Field>
          <Field label="Method" htmlFor="r-method">
            <Select id="r-method" value={method} onChange={(e) => setMethod(e.target.value as "gateway" | "manual")}>
              {hasOnlinePayment && <option value="gateway">Refund to customer&apos;s card via Paystack</option>}
              <option value="manual">Record a refund I made myself (cash or transfer)</option>
            </Select>
          </Field>
          <Field label="Reason" htmlFor="r-reason" required error={fields.reason}>
            <Textarea id="r-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className="min-h-[64px]" />
          </Field>
          <label className="flex items-center gap-2.5 text-sm text-ink">
            <Checkbox checked={restock} onCheckedChange={(v) => setRestock(v === true)} /> Return items to stock
          </label>
        </div>
      </DialogContent>
    </Dialog>
  );
}
