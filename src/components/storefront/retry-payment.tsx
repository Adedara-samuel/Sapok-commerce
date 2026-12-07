"use client";

import * as React from "react";
import { toast } from "sonner";
import { useStore } from "./provider";

export function RetryPayment({ orderNumber }: { orderNumber: string }) {
  const { actions, site } = useStore();
  const [pending, start] = React.useTransition();
  return (
    <button
      className="sf-btn"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await actions.retryPayment(site, orderNumber);
          if (r.ok) window.location.assign(r.data.authorizationUrl);
          else toast.error(r.error);
        })
      }
    >
      {pending ? "Opening payment…" : "Try payment again"}
    </button>
  );
}
