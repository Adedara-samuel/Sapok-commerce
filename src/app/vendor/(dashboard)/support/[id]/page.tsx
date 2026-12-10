import { notFound } from "next/navigation";
import { requireVendor } from "@/server/auth/vendor";
import { getTicket } from "@/server/support/service";
import { TicketView } from "../view";

export const metadata = { title: "Support request" };

export default async function VendorTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireVendor();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTicket(id, ctx.tenant.id);
  if (!t) notFound();
  return <TicketView base="/vendor" ticket={{ id: t.id, subject: t.subject, status: t.status, messages: t.messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })) }} />;
}
