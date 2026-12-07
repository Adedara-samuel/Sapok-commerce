import { notFound } from "next/navigation";
import { requireVendor } from "@/server/auth/vendor";
import { getTicket } from "@/server/support/service";
import { TICKET_STATUS, statusOf } from "@/lib/status";
import { Badge, Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { ReplyBox, TicketThread } from "@/components/app/support";
import { replyTicketAction } from "../../../actions";
import { CloseTicket } from "./close";

export const metadata = { title: "Support request" };

export default async function VendorTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireVendor();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTicket(id, ctx.tenant.id);
  if (!t) notFound();
  const s = statusOf(TICKET_STATUS, t.status);
  return (
    <>
      <PageHeader back={{ href: "/vendor/support", label: "Help & support" }} title={t.subject} meta={<Badge tone={s.tone}>{s.label}</Badge>} actions={t.status !== "CLOSED" ? <CloseTicket id={t.id} /> : undefined} />
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <TicketThread viewer="vendor_user" messages={t.messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() }))} />
        <Card>
          <CardBody>
            <ReplyBox ticketId={t.id} reply={replyTicketAction} disabled={t.status === "CLOSED" ? "This request is closed. Open a new one if you need more help." : undefined} />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
