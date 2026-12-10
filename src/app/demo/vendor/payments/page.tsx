import { PaymentsView } from "@/app/vendor/(dashboard)/payments/view";
import { requireDemo } from "../../gate";

export const metadata = { title: "Payments" };

export default async function DemoPaymentsPage() {
  const s = await requireDemo("/demo/vendor/payments", "vendor");
  const p = s.payment;
  return (
    <PaymentsView
      cfg={p.last4 ? { publicKey: p.publicKey, hasSecret: true, secretKeyLast4: "demo", isEnabled: p.isEnabled, isTestMode: p.publicKey.startsWith("pk_test_"), verifiedAt: p.verifiedAt } : null}
      webhookUrl="https://oja.sapoktech.xyz/api/webhooks/paystack/store/your-store-id"
      encryptionReady
      canEdit
      demoNote="This is how you connect your own Paystack account. In the demo, keys are never checked, saved or sent anywhere, so please don't enter your real secret key here."
    />
  );
}
