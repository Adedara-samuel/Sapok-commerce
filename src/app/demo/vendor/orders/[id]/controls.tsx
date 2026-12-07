"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Field, Textarea } from "@/components/ui/form";
import { useAction } from "@/components/app/use-action";
import { ACTION_LABEL, ORDER_STATUS_LABEL, REASON_REQUIRED, type OrderStatusKey } from "@/lib/order-status";
import { demoTransitionAction } from "../../actions";

export function DemoTransitions({ orderId, allowed }: { orderId: string; allowed: OrderStatusKey[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {allowed.map((to, i) => (
        <One key={to} orderId={orderId} to={to} primary={i === 0 && !REASON_REQUIRED.includes(to)} />
      ))}
    </div>
  );
}

function One({ orderId, to, primary }: { orderId: string; to: OrderStatusKey; primary: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [note, setNote] = React.useState("");
  const needs = REASON_REQUIRED.includes(to);
  const { run, pending } = useAction(demoTransitionAction, { onSuccess: () => setOpen(false) });
  const label = ACTION_LABEL[to] ?? ORDER_STATUS_LABEL[to];
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setNote(""); }}>
      <DialogTrigger asChild>
        <Button variant={primary ? "primary" : "secondary"} className={needs ? "text-danger-strong" : undefined}>
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent
        size="sm"
        title={label}
        description="In a real store the customer is notified automatically."
        footer={
          <>
            <DialogClose asChild><Button variant="secondary">Back</Button></DialogClose>
            <Button variant={needs ? "danger" : "primary"} loading={pending} disabled={needs && !note.trim()} onClick={() => run({ orderId, to, note })}>
              {label}
            </Button>
          </>
        }
      >
        <Field label={needs ? "Reason" : "Note (optional)"} htmlFor="d-note" required={needs}>
          <Textarea id="d-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="min-h-[72px]" />
        </Field>
      </DialogContent>
    </Dialog>
  );
}
