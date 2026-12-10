import { notFound } from "next/navigation";
import { EditProductView } from "@/app/vendor/(dashboard)/products/view";
import { demoProductDraft, demoTaxonomy } from "@/server/demo/vendor-views";
import { requireDemo } from "../../../gate";

export const metadata = { title: "Edit product" };

export default async function DemoEditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireDemo(`/demo/vendor/products/${id}`, "vendor");
  const draft = demoProductDraft(s, id);
  if (!draft) notFound();
  return <EditProductView base="/demo/vendor" draft={draft} currency="NGN" taxonomy={demoTaxonomy(s)} storeUrl="/demo/store" canEdit readOnlyReason="" />;
}
