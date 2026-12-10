import { notFound } from "next/navigation";
import { CustomerDetailView } from "@/app/vendor/(dashboard)/customers/view";
import { demoCustomerDetail } from "@/server/demo/vendor-views";
import { requireDemo } from "../../../gate";

export const metadata = { title: "Customer" };

export default async function DemoCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireDemo(`/demo/vendor/customers/${id}`, "vendor");
  const d = demoCustomerDetail(s, id);
  if (!d) notFound();
  return <CustomerDetailView base="/demo/vendor" d={d} currency="NGN" canEdit />;
}
