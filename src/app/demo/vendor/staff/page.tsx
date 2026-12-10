import { StaffView } from "@/app/vendor/(dashboard)/staff/view";
import { demoStaff } from "@/server/demo/vendor-views";
import { requireDemo } from "../../gate";

export const metadata = { title: "Staff & roles" };

export default async function DemoStaffPage() {
  const s = await requireDemo("/demo/vendor/staff", "vendor");
  const seats = s.staff.filter((u) => !u.isOwner && u.status !== "DISABLED").length;
  return <StaffView data={demoStaff(s)} meId="u-tunde" seatsLine={`${seats} of 5 staff seats used.`} atLimit={seats >= 5} granular={false} canEdit />;
}
