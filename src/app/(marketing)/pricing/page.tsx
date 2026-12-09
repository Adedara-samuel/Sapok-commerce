import { MarketingSections } from "../sections";
import { PageIntro } from "../page-intro";

/** Prices and the launch promo come from the database (Admin → Plans); refreshed every 5 minutes. */
export const revalidate = 300;
export const metadata = {
  title: "Pricing",
  description: "Simple monthly plans with no commission on your sales. Launch prices for early sellers.",
};

export default function PricingPage() {
  return (
    <>
      <PageIntro
        eyebrow="Pricing"
        title={<>Fair plans, <span className="bg-gradient-to-r from-brand to-accent bg-clip-text text-transparent">zero commission</span></>}
        text="One flat subscription. Every naira your customers pay goes into your own Paystack account. Paystack's standard fees apply to customer payments."
      />
      <MarketingSections show={["pricing", "faq", "cta"]} bare={["pricing"]} />
    </>
  );
}
