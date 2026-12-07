import { TrackForm } from "@/components/storefront/track-form";
import { demoStore } from "../context";

export const metadata = { title: "Track your order" };

export default async function DemoTrackFormPage() {
  await demoStore("/track");
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="sf-h text-3xl">Track your order</h1>
      <p className="sf-muted mt-2 text-sm">Paste the tracking link from an order confirmation.</p>
      <TrackForm />
    </div>
  );
}
