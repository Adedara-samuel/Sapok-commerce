import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { requireVendor } from "@/server/auth/vendor";
import { listTickets } from "@/server/support/service";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { TICKET_STATUS, statusOf } from "@/lib/status";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, CardBody, CardHeader, PageHeader } from "@/components/ui/primitives";
import { NewTicketForm } from "@/components/app/support";
import { openTicketAction } from "../../actions";

export const metadata = { title: "Help & support" };

export default async function VendorSupportPage() {
  const ctx = await requireVendor();
  const [{ rows }, ents] = await Promise.all([listTickets({ tenantId: ctx.tenant.id, pageSize: 50 }), getTenantEntitlements(ctx.tenant.id)]);
  return (
    <>
      <PageHeader title="Help & support" description={ents["support.priority"].enabled ? "Your plan includes priority support." : "Our team usually replies within one business day."} />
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
                    <Link href={`/vendor/support/${t.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-ink">{t.subject}</div>
                        <div className="text-xs text-muted">
                          Updated {formatDateTime(t.updatedAt)} · {t._count.messages} message{t._count.messages === 1 ? "" : "s"}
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
            <NewTicketForm open={openTicketAction} />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
