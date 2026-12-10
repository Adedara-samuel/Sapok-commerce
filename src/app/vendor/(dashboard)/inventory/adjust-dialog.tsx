"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Field, Input, Select } from "@/components/ui/form";
import { useAction } from "@/components/app/use-action";
import { cn } from "@/lib/utils";
import { useVendorActions } from "@/components/app/vendor-kit";

export function AdjustStockDialog({ variantId, label, onHand, reserved }: { variantId: string; label: string; onHand: number; reserved: number }) {
  const [open, setOpen] = React.useState(false);
  const [mode, setMode] = React.useState<"delta" | "set">("delta");
  const [qty, setQty] = React.useState("");
  const [type, setType] = React.useState<"RESTOCK" | "ADJUSTMENT" | "DAMAGE">("RESTOCK");
  const [reason, setReason] = React.useState("");
  const { run, pending } = useAction(useVendorActions().adjustStockAction, { onSuccess: () => setOpen(false) });
  const n = Math.trunc(Number(qty));
  const valid = qty.trim() !== "" && Number.isFinite(n) && (mode === "set" ? n >= 0 : n !== 0);
  const after = mode === "set" ? n : onHand + (type === "DAMAGE" ? -Math.abs(n) : n);
  const tooLow = valid && after < reserved;

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setQty(""); setReason(""); } }}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">Adjust</Button>
      </DialogTrigger>
      <DialogContent
        size="sm"
        title="Adjust stock"
        description={label}
        footer={
          <>
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button
              loading={pending}
              disabled={!valid || !reason.trim() || after < 0 || tooLow}
              onClick={() => run({ variantId, mode, quantity: mode === "set" ? n : type === "DAMAGE" ? -Math.abs(n) : n, type: mode === "set" ? "ADJUSTMENT" : type, reason })}
            >
              Save
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 rounded-md border border-line p-0.5" role="radiogroup" aria-label="Adjustment type">
            {(["delta", "set"] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={cn("rounded px-3 py-1.5 text-sm font-medium", mode === m ? "bg-surface-2 text-ink" : "text-muted hover:text-ink")}>
                {m === "delta" ? "Add or remove" : "Set exact count"}
              </button>
            ))}
          </div>
          {mode === "delta" && (
            <Field label="Reason type" htmlFor="adj-type">
              <Select id="adj-type" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
                <option value="RESTOCK">Received new stock</option>
                <option value="ADJUSTMENT">Correction</option>
                <option value="DAMAGE">Damaged or lost</option>
              </Select>
            </Field>
          )}
          <Field
            label={mode === "set" ? "New on-hand count" : type === "DAMAGE" ? "Units to remove" : "Units to add (negative to remove)"}
            htmlFor="adj-qty"
            hint={valid ? `On hand: ${onHand} → ${after}${reserved ? ` · ${reserved} reserved by unpaid orders` : ""}` : `Currently ${onHand} on hand${reserved ? `, ${reserved} reserved` : ""}`}
            error={tooLow ? `Can't go below the ${reserved} units reserved for unpaid orders` : after < 0 && valid ? "Stock can't go below zero" : undefined}
          >
            <Input id="adj-qty" type="number" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
          </Field>
          <Field label="Note" htmlFor="adj-reason" required hint="Saved in the stock history.">
            <Input id="adj-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="e.g. Delivery from supplier, invoice 2231" />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
