import { notFound } from "next/navigation";
import { TicketView } from "@/app/vendor/(dashboard)/support/view";
import { requireDemo } from "../../../gate";

export const metadata = { title: "Support request" };

export default async function DemoTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireDemo(`/demo/vendor/support/${id}`, "vendor");
  const t = s.tickets.find((x) => x.id === id);
  if (!t) notFound();
  return <TicketView base="/demo/vendor" ticket={{ id: t.id, subject: t.subject, status: t.status, messages: t.messages }} />;
}
