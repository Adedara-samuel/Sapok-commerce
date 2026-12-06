import type { Metadata } from "next";
import { requirePlatformUser } from "@/server/auth/platform";
import { AppShell } from "@/components/app/shell";
import { titleCase } from "@/lib/utils";
import { adminLogoutAction } from "../actions";

export const metadata: Metadata = { title: { default: "SAPOK Admin", template: "%s · SAPOK Admin" }, robots: { index: false } };

export default async function AdminConsoleLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePlatformUser();
  return (
    <AppShell area="admin" base="/admin" user={{ name: user.name, email: user.email, subtitle: `SAPOK TECH · ${titleCase(user.role)}` }} signOut={adminLogoutAction}>
      {children}
    </AppShell>
  );
}
