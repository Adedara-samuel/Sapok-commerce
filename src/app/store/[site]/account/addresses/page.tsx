import { storeCustomer } from "@/server/storefront/page-helpers";
import { listAddresses } from "@/server/storefront/account";
import { AccountShell } from "@/components/storefront/account-nav";
import { AddressBook } from "@/components/storefront/account-forms";

export const metadata = { title: "Addresses", robots: { index: false } };

export default async function AddressesPage({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  const { customer, href } = await storeCustomer(site, "/account/addresses");
  const addresses = await listAddresses(customer.id);
  return (
    <AccountShell href={href} active="addresses" name={customer.name}>
      <AddressBook addresses={addresses} defaultName={customer.name} />
    </AccountShell>
  );
}
