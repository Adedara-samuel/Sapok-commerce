"use client";

import * as React from "react";
import { Ban, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/overlay";
import { Textarea } from "@/components/ui/form";
import { useAction } from "@/components/app/use-action";
import { useVendorActions } from "@/components/app/vendor-kit";

export function BlockButton({ customerId, blocked, name }: { customerId: string; blocked: boolean; name: string }) {
  const { run } = useAction(useVendorActions().setCustomerBlockedAction);
  return blocked ? (
    <Button variant="secondary" onClick={() => run(customerId, false)}>
      <CircleCheck /> Unblock
    </Button>
  ) : (
    <ConfirmDialog
      trigger={
        <Button variant="secondary" className="text-danger-strong">
          <Ban /> Block
        </Button>
      }
      title={`Block ${name}?`}
      description="They won't be able to place new orders at your store. Existing orders are not affected."
      confirmLabel="Block customer"
      onConfirm={async () => {
        await run(customerId, true);
      }}
    />
  );
}

export function NoteEditor({ customerId, note }: { customerId: string; note: string }) {
  const [value, setValue] = React.useState(note);
  const { run, pending } = useAction(useVendorActions().setCustomerNoteAction);
  return (
    <div className="flex flex-col gap-2">
      <Textarea value={value} onChange={(e) => setValue(e.target.value)} maxLength={2000} placeholder="Private notes about this customer (only your team sees these)" aria-label="Customer notes" className="min-h-[96px]" />
      {value !== note && (
        <div className="flex justify-end">
          <Button size="sm" loading={pending} onClick={() => run(customerId, value)}>
            Save note
          </Button>
        </div>
      )}
    </div>
  );
}
