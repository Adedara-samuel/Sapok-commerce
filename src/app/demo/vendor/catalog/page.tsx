import { CatalogView, catalogTab } from "@/app/vendor/(dashboard)/catalog/view";
import { demoCatalog } from "@/server/demo/vendor-views";
import { requireDemo } from "../../gate";

export const metadata = { title: "Categories & brands" };

export default async function DemoCatalogPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const s = await requireDemo("/demo/vendor/catalog", "vendor");
  const { tab } = await searchParams;
  return <CatalogView base="/demo/vendor" tab={catalogTab(tab)} data={demoCatalog(s)} canEdit />;
}
