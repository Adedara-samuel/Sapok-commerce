import { DashboardView } from "@/app/vendor/(dashboard)/dashboard-view";
import { demoChecklist, demoDashboard } from "@/server/demo/vendor-views";
import { DEMO_IDENTITIES } from "@/server/demo/fixtures";
import { requireDemo } from "../gate";

export const metadata = { title: "Dashboard" };

export default async function DemoVendorDashboard({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const s = await requireDemo("/demo/vendor", "vendor");
  const { days: raw } = await searchParams;
  const days = [7, 30, 90].includes(Number(raw)) ? Number(raw) : 30;
  return <DashboardView base="/demo/vendor" firstName={DEMO_IDENTITIES.vendor.name.split(" ")[0]} businessName={s.settings.name} currency="NGN" days={days} d={demoDashboard(s, days)} checklist={demoChecklist(s, "/demo/vendor")} />;
}
