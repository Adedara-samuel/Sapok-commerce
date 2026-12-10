import { SettingsView } from "@/app/vendor/(dashboard)/settings/view";
import { demoSettings } from "@/server/demo/vendor-views";
import { requireDemo } from "../../gate";

export const metadata = { title: "Store settings" };

export default async function DemoSettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const s = await requireDemo("/demo/vendor/settings", "vendor");
  const { tab } = await searchParams;
  return <SettingsView base="/demo/vendor" tab={tab} data={demoSettings(s)} editable canBill />;
}
