"use client";

import { useRouter } from "next/navigation";
import { NewTicketForm, ReplyBox } from "@/components/app/support";
import { useVendorKit } from "@/components/app/vendor-kit";

/** Support forms wired to the dashboard's kit (real actions, or the demo's sandbox ones). */
export function KitNewTicketForm() {
  const { actions } = useVendorKit();
  return <NewTicketForm open={actions.openTicketAction} />;
}

export function KitReplyBox({ ticketId, disabled }: { ticketId: string; disabled?: string }) {
  const { actions } = useVendorKit();
  useRouter();
  return <ReplyBox ticketId={ticketId} reply={actions.replyTicketAction} disabled={disabled} />;
}
