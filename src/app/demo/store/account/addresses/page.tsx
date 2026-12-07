import { redirect } from "next/navigation";
import { AccountShell } from "@/components/storefront/account-nav";
import { AddressBook } from "@/components/storefront/account-forms";
import { DEMO_IDENTITIES } from "@/server/demo/fixtures";
import { demoStore } from "../../context";

export const metadata = { title: "Addresses" };

export default async function DemoAddressesPage() {
  const { s, href } = await demoStore("/account/addresses");
  if (!s.shopperSignedIn) redirect("/demo/store/account/login");
  return (
    <AccountShell href={href} active="addresses" name={DEMO_IDENTITIES.customer.name}>
      <AddressBook addresses={s.addresses} defaultName={DEMO_IDENTITIES.customer.name} />
    </AccountShell>
  );
}
