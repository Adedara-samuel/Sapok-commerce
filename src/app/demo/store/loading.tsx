import { StoreSkeleton } from "@/components/storefront/skeleton";
import { TopProgress } from "@/components/app/oja-loader";

export default function Loading() {
  return (
    <>
      <TopProgress color="var(--s-primary)" tail="var(--s-accent)" />
      <StoreSkeleton />
    </>
  );
}
