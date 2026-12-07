"use client";

import * as React from "react";
import { Dialog as D } from "radix-ui";

/** Store-themed confirmation dialog (never the browser's native confirm). */
export function StoreConfirm({ trigger, title, description, confirmLabel = "Confirm", onConfirm }: { trigger: React.ReactNode; title: string; description?: string; confirmLabel?: string; onConfirm: () => Promise<void> | void }) {
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Trigger asChild>{trigger}</D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-fade-in" />
        <D.Content className="sf fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 border p-6 shadow-xl sf-border sf-radius data-[state=open]:animate-slide-up" style={{ background: "var(--s-bg)" }}>
          <D.Title className="sf-h text-lg">{title}</D.Title>
          <D.Description className={description ? "sf-muted mt-2 text-sm" : "sr-only"}>{description ?? title}</D.Description>
          <div className="mt-6 flex justify-end gap-2">
            <D.Close className="sf-btn sf-btn-outline sf-btn-sm">Cancel</D.Close>
            <button
              className="sf-btn sf-btn-sm"
              disabled={pending}
              onClick={async () => {
                setPending(true);
                try {
                  await onConfirm();
                  setOpen(false);
                } finally {
                  setPending(false);
                }
              }}
            >
              {pending ? "Please wait…" : confirmLabel}
            </button>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
