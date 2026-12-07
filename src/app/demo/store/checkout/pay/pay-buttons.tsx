"use client";

import * as React from "react";
import { toast } from "sonner";
import { simulatePaymentAction } from "./actions";

export function PayButtons({ orderNumber }: { orderNumber: string }) {
  const [pending, setPending] = React.useState<string | null>(null);
  const go = async (outcome: "success" | "failed") => {
    setPending(outcome);
    const r = await simulatePaymentAction(orderNumber, outcome);
    if (r && !r.ok) {
      toast.error(r.error);
      setPending(null);
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <button className="sf-btn w-full" disabled={!!pending} onClick={() => go("success")}>
        {pending === "success" ? "Processing…" : "Simulate successful payment"}
      </button>
      <button className="sf-btn sf-btn-outline w-full" disabled={!!pending} onClick={() => go("failed")}>
        {pending === "failed" ? "Processing…" : "Simulate declined payment"}
      </button>
    </div>
  );
}
