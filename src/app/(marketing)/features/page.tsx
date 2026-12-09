import { MarketingSections } from "../sections";
import { PageIntro } from "../page-intro";

export const revalidate = 300;
export const metadata = {
  title: "Features",
  description: "Everything you need to sell online: Oja Pay into your own Paystack, Oja Studio store design, Oja Dispatch delivery, reviews, discounts, staff roles and real reports.",
};

export default function FeaturesPage() {
  return (
    <>
      <PageIntro
        eyebrow="Features"
        title={<>Everything your <span className="bg-gradient-to-r from-brand to-accent bg-clip-text text-transparent">Oja</span> needs</>}
        text="From the first product photo to the delivered order: design, payments, stock, delivery, promotions, reviews and your team, all in one place."
      />
      <MarketingSections show={["features", "nigeria", "steps", "cta"]} />
    </>
  );
}
