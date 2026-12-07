import Link from "next/link";
import { SignOutButton } from "./account-forms";

export function AccountShell({ href, active, name, children }: { href: (p: string) => string; active: "orders" | "addresses" | "wishlist"; name: string; children: React.ReactNode }) {
  const items = [
    { key: "orders", label: "Orders", path: "/account" },
    { key: "addresses", label: "Addresses", path: "/account/addresses" },
    { key: "wishlist", label: "Wishlist", path: "/account/wishlist" },
  ] as const;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="sf-muted text-sm">My account</p>
          <h1 className="sf-h text-3xl">Hello, {name.split(" ")[0]}</h1>
        </div>
        <SignOutButton />
      </div>
      <nav className="mb-8 flex gap-2 overflow-x-auto" aria-label="Account">
        {items.map((i) => (
          <Link key={i.key} href={href(i.path)} aria-current={active === i.key ? "page" : undefined} className="sf-chip">
            {i.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
