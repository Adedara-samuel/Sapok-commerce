import { redirect } from "next/navigation";
import { Heart } from "lucide-react";
import { AccountShell } from "@/components/storefront/account-nav";
import { ProductCard } from "@/components/storefront/product-card";
import { DEMO_IDENTITIES } from "@/server/demo/fixtures";
import { demoStore } from "../../context";

export const metadata = { title: "Wishlist" };

export default async function DemoWishlistPage() {
  const { s, href, repo, ctx } = await demoStore("/account/wishlist");
  if (!s.shopperSignedIn) redirect("/demo/store/account/login");
  const slugs = s.products.filter((p) => s.wishlist.includes(p.id)).map((p) => p.slug);
  const products = (await Promise.all(slugs.map((x) => repo.product(x)))).filter((p): p is NonNullable<typeof p> => !!p);
  return (
    <AccountShell href={href} active="wishlist" name={DEMO_IDENTITIES.customer.name}>
      {products.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <Heart className="sf-muted size-10" />
          <p className="font-medium">Your wishlist is empty</p>
          <p className="sf-muted text-sm">Tap the heart on any product to save it.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} p={p} card={ctx.theme.productCard} currency="NGN" href={href} />
          ))}
        </div>
      )}
    </AccountShell>
  );
}
