import { BillingView } from "@/app/vendor/(dashboard)/billing/view";
import { planCards } from "@/app/vendor/(dashboard)/billing/plan-cards";
import { DEMO_BILLING_TXNS, DEMO_PLAN_ID, DEMO_PLANS } from "@/server/demo/vendor-fixtures";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/primitives";
import { requireDemo } from "../../gate";

export const metadata = { title: "Plan & billing" };

export default async function DemoBillingPage() {
  const s = await requireDemo("/demo/vendor/billing", "vendor");
  const renews = new Date(Date.now() + 21 * 86_400_000);
  const seats = s.staff.filter((u) => !u.isOwner && u.status !== "DISABLED").length;
  return (
    <BillingView
      paymentsReady
      notice={{ title: "Demo mode", body: "These are Oja's real plans and launch prices. Buying is switched off in the demo; in your store, the button opens Paystack's secure checkout." }}
      data={{
        summary: [
          { label: "Plan", value: "Business" },
          { label: "License", value: <Badge tone="success">Active</Badge> },
          { label: "Renews / expires", value: formatDate(renews) },
          { label: "Billing", value: `${formatMoney(24_500_00, "NGN")} monthly` },
          { label: "Saved card", value: "Visa •••• 4081 · used for automatic renewals" },
        ],
        usage: [
          { label: "Products", used: s.products.length, max: 1000, limitLabel: "1,000 products" },
          { label: "Staff seats", used: seats, max: 5, limitLabel: "5 seats" },
        ],
        plans: planCards(DEMO_PLANS, DEMO_PLAN_ID, false),
        txns: DEMO_BILLING_TXNS,
      }}
    />
  );
}
