import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { TICKET_STATUS, statusOf } from "@/lib/status";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, CardBody, CardHeader, PageHeader } from "@/components/ui/primitives";
import { TicketThread, type ThreadMessage } from "@/components/app/support";
import { KitNewTicketForm, KitReplyBox } from "./kit-forms";
import { CloseTicket } from "./[id]/close";

export type TicketRow = { id: string; subject: string; status: string; updatedAt: Date | string; messageCount: number };

export function SupportView({ base, rows, priority }: { base: string; rows: TicketRow[]; priority: boolean }) {
  return (
    <>
      <PageHeader title="Oja Help" description={priority ? "Your plan includes priority support." : "Our team usually replies within one business day."} />
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <Card>
          <CardHeader title="Your requests" />
          {rows.length === 0 ? (
            <CardBody className="flex items-center gap-2 text-sm text-muted">
              <LifeBuoy className="size-4" /> You haven&apos;t contacted support yet.
            </CardBody>
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((t) => {
                const s = statusOf(TICKET_STATUS, t.status);
                return (
                  <li key={t.id}>
                    <Link href={`${base}/support/${t.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-ink">{t.subject}</div>
                        <div className="text-xs text-muted">
                          Updated {formatDateTime(t.updatedAt)} · {t.messageCount} message{t.messageCount === 1 ? "" : "s"}
                        </div>
                      </div>
                      <Badge tone={s.tone}>{t.status === "PENDING" ? "Reply from SAPOK" : s.label}</Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Contact SAPOK support" />
          <CardBody>
            <KitNewTicketForm />
          </CardBody>
        </Card>
      </div>
    </>
  );
}

export function TicketView({ base, ticket }: { base: string; ticket: { id: string; subject: string; status: string; messages: ThreadMessage[] } }) {
  const s = statusOf(TICKET_STATUS, ticket.status);
  return (
    <>
      <PageHeader back={{ href: `${base}/support`, label: "Help & support" }} title={ticket.subject} meta={<Badge tone={s.tone}>{s.label}</Badge>} actions={ticket.status !== "CLOSED" ? <CloseTicket id={ticket.id} /> : undefined} />
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <TicketThread viewer="vendor_user" messages={ticket.messages} />
        <Card>
          <CardBody>
            <KitReplyBox ticketId={ticket.id} disabled={ticket.status === "CLOSED" ? "This request is closed. Open a new one if you need more help." : undefined} />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
