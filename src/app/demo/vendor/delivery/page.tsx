import { DeliveryView } from "@/app/vendor/(dashboard)/delivery/view";
import { requireDemo } from "../../gate";

export const metadata = { title: "Delivery" };

export default async function DemoDeliveryPage() {
  const s = await requireDemo("/demo/vendor/delivery", "vendor");
  return <DeliveryView data={{ zones: s.zones, methods: [...s.methods].sort((a, b) => a.sortOrder - b.sortOrder), riders: s.riders }} currency="NGN" canEdit />;
}
