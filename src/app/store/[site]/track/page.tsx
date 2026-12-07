import { openStore } from "@/server/storefront/page-helpers";
import { TrackForm } from "@/components/storefront/track-form";

export const metadata = { title: "Track your order" };

export default async function TrackPage({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  const { ctx } = await openStore(site);
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="sf-h text-3xl">Track your order</h1>
      <p className="sf-muted mt-2 text-sm">
        Use the tracking link in your order confirmation email{ctx.customer ? ", or open the order from your account" : ""}. You can also paste the link or code below.
      </p>
      <TrackForm />
    </div>
  );
}
