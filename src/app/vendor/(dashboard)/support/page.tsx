import { requireVendor } from "@/server/auth/vendor";
import { listTickets } from "@/server/support/service";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { SupportView } from "./view";

export const metadata = { title: "Help & support" };

export default async function VendorSupportPage() {
  const ctx = await requireVendor();
  const [{ rows }, ents] = await Promise.all([listTickets({ tenantId: ctx.tenant.id, pageSize: 50 }), getTenantEntitlements(ctx.tenant.id)]);
  return <SupportView base="/vendor" priority={ents["support.priority"].enabled} rows={rows.map((t) => ({ id: t.id, subject: t.subject, status: t.status, updatedAt: t.updatedAt, messageCount: t._count.messages }))} />;
}
