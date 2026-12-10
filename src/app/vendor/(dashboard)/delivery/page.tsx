import { requireVendor } from "@/server/auth/vendor";
import { deliverySetup } from "@/server/delivery/service";
import { DeliveryView } from "./view";

export const metadata = { title: "Delivery" };

export default async function DeliveryPage() {
  const ctx = await requireVendor("delivery.manage");
  const data = await deliverySetup(ctx.tenant.id);
  return <DeliveryView data={data} currency={ctx.tenant.currency} canEdit={ctx.access === "full"} />;
}
