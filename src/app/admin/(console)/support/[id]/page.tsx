import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePlatformUser } from "@/server/auth/platform";
import { getTicket } from "@/server/support/service";
import { TICKET_STATUS, statusOf } from "@/lib/status";
import { Badge, Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { ReplyBox, TicketStatusSelect, TicketThread } from "@/components/app/support";
import { replyTicketAction, setTicketStatusAction } from "../../../actions";

export const metadata = { title: "Support ticket" };

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePlatformUser(["SUPER_ADMIN", "PLATFORM_ADMIN", "SUPPORT"]);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTicket(id);
  if (!t) notFound();
  const s = statusOf(TICKET_STATUS, t.status);
  return (
    <>
      <PageHeader
        back={{ href: "/admin/support", label: "Support" }}
        title={t.subject}
        meta={<Badge tone={s.tone}>{s.label}</Badge>}
        description={
          <>
            From <Link href={`/admin/vendors/${t.tenant.id}`} className="font-medium text-ink hover:underline">{t.tenant.businessName}</Link>
            {t.priority === "high" ? " · priority support plan" : ""}
          </>
        }
        actions={<TicketStatusSelect ticketId={t.id} status={t.status} setStatus={setTicketStatusAction} />}
      />
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <TicketThread viewer="platform_user" messages={t.messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() }))} />
        <Card>
          <CardBody>
            <ReplyBox ticketId={t.id} reply={replyTicketAction} disabled={t.status === "CLOSED" ? "This ticket is closed. Re-open it to reply." : undefined} />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
