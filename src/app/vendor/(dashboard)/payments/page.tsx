import { requireVendor } from "@/server/auth/vendor";
import { getPaymentConfigSafe } from "@/server/store/settings";
import { env, integrations } from "@/server/env";
import { PaymentsView } from "./view";

export const metadata = { title: "Payments" };

export default async function PaymentsPage() {
  const ctx = await requireVendor("payments.manage");
  const cfg = await getPaymentConfigSafe(ctx.tenant.id);
  return (
    <PaymentsView
      cfg={cfg ? { publicKey: cfg.publicKey ?? "", hasSecret: cfg.hasSecret, secretKeyLast4: cfg.secretKeyLast4 ?? null, isEnabled: cfg.isEnabled, isTestMode: cfg.isTestMode, verifiedAt: cfg.verifiedAt ?? null } : null}
      webhookUrl={`${env().APP_URL}/api/webhooks/paystack/store/${ctx.tenant.id}`}
      encryptionReady={integrations().encryption}
      canEdit={ctx.access === "full"}
    />
  );
}
