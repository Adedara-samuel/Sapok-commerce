import { StoreSkeleton } from "@/components/storefront/skeleton";
import { TopProgress } from "@/components/app/oja-loader";

/** Vendor storefronts load in the store's own colours, never Oja's branding. */
export default function Loading() {
  return (
    <>
      <TopProgress color="var(--s-primary)" tail="var(--s-accent)" />
      <StoreSkeleton />
    </>
  );
}
