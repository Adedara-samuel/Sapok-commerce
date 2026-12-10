"use client";

import * as React from "react";
import { Eye, EyeOff, MessageSquareReply } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { useAction } from "@/components/app/use-action";
import { useVendorActions } from "@/components/app/vendor-kit";

export function ReviewVisibility({ reviewId, hidden, canManage }: { reviewId: string; hidden: boolean; canManage: boolean }) {
  const { run, pending } = useAction(useVendorActions().setReviewStatusAction);
  if (!canManage) return null;
  return hidden ? (
    <Button size="sm" variant="secondary" loading={pending} onClick={() => run(reviewId, "PUBLISHED")}>
      <Eye /> Show on store
    </Button>
  ) : (
    <Button size="sm" variant="ghost" loading={pending} onClick={() => run(reviewId, "HIDDEN")}>
      <EyeOff /> Hide
    </Button>
  );
}

export function ReviewReply({ reviewId, reply, canManage }: { reviewId: string; reply: string | null; canManage: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [value, setValue] = React.useState(reply ?? "");
  const { run, pending } = useAction(useVendorActions().replyToReviewAction);

  if (!open) {
    return reply ? (
      <div className="mt-3 rounded-lg border border-line bg-surface-2 p-3 text-sm">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-2">Your reply</span>
          {canManage && (
            <button type="button" className="text-xs font-medium text-brand hover:underline" onClick={() => setOpen(true)}>
              Edit
            </button>
          )}
        </div>
        <p className="whitespace-pre-line text-ink-2">{reply}</p>
      </div>
    ) : canManage ? (
      <Button size="sm" variant="ghost" className="mt-2" onClick={() => setOpen(true)}>
        <MessageSquareReply /> Reply publicly
      </Button>
    ) : null;
  }

  return (
    <div className="mt-3 flex flex-col gap-2">
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={1000}
        autoFocus
        aria-label="Reply to this review"
        placeholder="Thank the shopper or address their concern. Everyone visiting the product can see your reply."
        className="min-h-[88px]"
      />
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={() => { setValue(reply ?? ""); setOpen(false); }}>
          Cancel
        </Button>
        {reply && (
          <Button size="sm" variant="secondary" loading={pending} onClick={async () => { const r = await run(reviewId, ""); if (r?.ok) { setValue(""); setOpen(false); } }}>
            Remove reply
          </Button>
        )}
        <Button size="sm" loading={pending} disabled={!value.trim()} onClick={async () => { const r = await run(reviewId, value); if (r?.ok) setOpen(false); }}>
          Post reply
        </Button>
      </div>
    </div>
  );
}
