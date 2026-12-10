import { ReportsView } from "@/app/vendor/(dashboard)/reports/view";
import { demoReports } from "@/server/demo/vendor-views";
import { parseRange } from "@/lib/range";
import { requireDemo } from "../../gate";

export const metadata = { title: "Reports" };

export default async function DemoReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const s = await requireDemo("/demo/vendor/reports", "vendor");
  const range = parseRange(await searchParams, 30);
  return <ReportsView base="/demo/vendor" range={range} r={demoReports(s, range)} currency="NGN" exportHref={null} canBill />;
}
