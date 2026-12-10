import { SupportView } from "@/app/vendor/(dashboard)/support/view";
import { requireDemo } from "../../gate";

export const metadata = { title: "Help & support" };

export default async function DemoSupportPage() {
  const s = await requireDemo("/demo/vendor/support", "vendor");
  return <SupportView base="/demo/vendor" priority={false} rows={s.tickets.map((t) => ({ id: t.id, subject: t.subject, status: t.status, updatedAt: t.updatedAt, messageCount: t.messages.length }))} />;
}
