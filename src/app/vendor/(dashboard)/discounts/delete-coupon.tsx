"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/overlay";
import { useAction } from "@/components/app/use-action";
import { useVendorActions } from "@/components/app/vendor-kit";

export function DeleteCoupon({ id, code }: { id: string; code: string }) {
  const { run } = useAction(useVendorActions().deleteCouponAction);
  return (
    <ConfirmDialog
      trigger={
        <Button variant="danger-ghost" size="icon" aria-label={`Delete ${code}`}>
          <Trash2 />
        </Button>
      }
      title={`Delete ${code}?`}
      description="Customers can no longer use this code. Orders that already used it are unaffected."
      confirmLabel="Delete"
      onConfirm={async () => {
        await run(id);
      }}
    />
  );
}
