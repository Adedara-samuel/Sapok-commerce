import Link from "next/link";
import { Heart } from "lucide-react";
import { storeCustomer } from "@/server/storefront/page-helpers";
import { wishlistProductIds } from "@/server/storefront/account";
import { createDbStorefrontRepo } from "@/server/storefront/repo";
import { AccountShell } from "@/components/storefront/account-nav";
import { ProductCard } from "@/components/storefront/product-card";
import { db } from "@/server/db";

export const metadata = { title: "Wishlist", robots: { index: false } };

export default async function WishlistPage({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  const { customer, href, tenantId, ctx } = await storeCustomer(site, "/account/wishlist");
  const ids = await wishlistProductIds(tenantId, customer.id);
  const repo = createDbStorefrontRepo(tenantId);
  const slugs = ids.length ? await db.product.findMany({ where: { id: { in: ids }, tenantId, status: "ACTIVE", deletedAt: null }, select: { slug: true } }) : [];
  const products = (await Promise.all(slugs.map((s) => repo.product(s.slug)))).filter((p): p is NonNullable<typeof p> => !!p);
  return (
    <AccountShell href={href} active="wishlist" name={customer.name}>
      {products.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <Heart className="sf-muted size-10" />
          <p className="font-medium">Your wishlist is empty</p>
          <p className="sf-muted text-sm">Tap the heart on any product to save it for later.</p>
          <Link href={href("/shop")} className="sf-btn mt-2">Browse products</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} p={p} card={ctx.theme.productCard} currency={ctx.store.currency} href={href} />
          ))}
        </div>
      )}
    </AccountShell>
  );
}
