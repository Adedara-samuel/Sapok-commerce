import { MarketingSections } from "../sections";
import { PageIntro } from "../page-intro";

export const revalidate = 300;
export const metadata = {
  title: "FAQ",
  description: "Answers about Oja: setup, payments, delivery, templates, plans and your data.",
};

export default function FaqPage() {
  return (
    <>
      <PageIntro eyebrow="FAQ" title="Questions, answered" text="Everything people usually ask before opening their Oja. Can't find yours? Book a demo and ask us directly." />
      <MarketingSections show={["faq", "cta"]} bare={["faq"]} />
    </>
  );
}
