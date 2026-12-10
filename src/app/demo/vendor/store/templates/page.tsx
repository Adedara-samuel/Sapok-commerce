import { TemplatesView } from "@/app/vendor/(dashboard)/store/templates/view";
import { requireDemo } from "../../../gate";

export const metadata = { title: "Templates" };

export default async function DemoTemplatesPage({ searchParams }: { searchParams: Promise<{ style?: string }> }) {
  const s = await requireDemo("/demo/vendor/store/templates", "vendor");
  const { style } = await searchParams;
  return <TemplatesView base="/demo/vendor" style={style} activeKey={s.design.templateKey} saved={[s.design.templateKey, ...Object.keys(s.design.saved)]} premiumOk canWrite canBill />;
}
