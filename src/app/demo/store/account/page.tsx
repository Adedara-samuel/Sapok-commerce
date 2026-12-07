import Link from "next/link";
import { redirect } from "next/navigation";
import { Package } from "lucide-react";
import { ORDER_STATUS_LABEL } from "@/lib/order-status";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { AccountShell } from "@/components/storefront/account-nav";
import { DEMO_IDENTITIES } from "@/server/demo/fixtures";
import { demoOrderSummary } from "@/server/demo/views";
import { demoStore } from "../context";

export const metadata = { title: "My orders" };

export default async function DemoAccountPage() {
  const { s, href } = await demoStore("/account");
  if (!s.shopperSignedIn) redirect("/demo/store/account/login");
  const orders = s.orders.filter((o) => o.customerId === "c-chioma").map(demoOrderSummary);
  return (
    <AccountShell href={href} active="orders" name={DEMO_IDENTITIES.customer.name}>
      {orders.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <Package className="sf-muted size-10" />
          <p className="font-medium">No orders yet</p>
        </div>
      ) : (
        <ul className="divide-y border-y" style={{ borderColor: "var(--s-border)" }}>
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={href(`/account/orders/${o.orderNumber}`)} className="flex items-center gap-4 py-4 hover:opacity-80">
                <span className="grid size-16 shrink-0 place-items-center overflow-hidden sf-radius sf-surface">
                  {o.firstImage && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={o.firstImage} alt="" className="size-full object-cover" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{o.orderNumber}</span>
                  <span className="sf-muted text-sm">
                    {formatDate(o.placedAt)} · {o.itemCount} item{o.itemCount === 1 ? "" : "s"}
                  </span>
                </span>
                <span className="text-right">
                  <span className="tabular block font-semibold">{formatMoney(o.totalMinor, "NGN")}</span>
                  <span className="sf-muted text-sm">{ORDER_STATUS_LABEL[o.status]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AccountShell>
  );
}
