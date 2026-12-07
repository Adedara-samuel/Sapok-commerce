import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requireDemo } from "../../../gate";
import { PageHeader } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { DemoProductEditor } from "./editor";

export const metadata = { title: "Product" };

export default async function DemoProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireDemo(`/demo/vendor/products/${id}`, "vendor");
  const p = s.products.find((x) => x.id === id);
  if (!p) notFound();
  return (
    <>
      <PageHeader
        back={{ href: "/demo/vendor/products", label: "Products" }}
        title={p.name}
        description={p.shortDescription}
        actions={
          p.status === "ACTIVE" ? (
            <Button variant="secondary" asChild>
              <a href={`/demo/store/products/${p.slug}`} target="_blank" rel="noreferrer">
                View in store <ExternalLink />
              </a>
            </Button>
          ) : undefined
        }
      />
      <DemoProductEditor key={JSON.stringify(p.variants)} id={p.id} status={p.status} isFeatured={p.isFeatured} variants={p.variants.map((v) => ({ id: v.id, title: v.title, priceMinor: v.priceMinor, onHand: v.onHand, reserved: v.reserved }))} />
    </>
  );
}
