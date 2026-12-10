"use client";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/overlay";
import { useAction } from "@/components/app/use-action";
import { useVendorActions } from "@/components/app/vendor-kit";

export function CloseTicket({ id }: { id: string }) {
  const { run } = useAction(useVendorActions().closeTicketAction);
  return (
    <ConfirmDialog
      trigger={<Button variant="secondary">Mark as solved</Button>}
      title="Close this request?"
      description="Close it if your issue is resolved. You can always open a new request."
      tone="primary"
      confirmLabel="Close request"
      onConfirm={async () => {
        await run(id);
      }}
    />
  );
}
