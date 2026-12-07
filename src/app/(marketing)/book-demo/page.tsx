import { CheckCircle2 } from "lucide-react";
import { env } from "@/server/env";
import { db } from "@/server/db";
import { Card, CardBody } from "@/components/ui/primitives";
import { BookDemoForm } from "./form";

export const metadata = { title: "Book a demo", description: "See SAPOK COMMERCE in action. Book a free 30-minute demo with the SAPOK TECH team." };

export default async function BookDemoPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams;
  const planRow = plan && /^[A-Z0-9_]{2,30}$/.test(plan) ? await db.subscriptionPlan.findUnique({ where: { code: plan }, select: { name: true, isActive: true } }).catch(() => null) : null;
  return (
    <section className="py-12 md:py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <div className="eyebrow text-brand">Book a demo</div>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">See SAPOK COMMERCE in action</h1>
          <p className="mt-3 text-ink-2">A free 30-minute call with our team. Bring your questions; we&apos;ll bring your future store.</p>
          <ul className="mt-8 flex flex-col gap-4">
            {[
              "A walkthrough of the dashboard and a storefront template for your industry",
              "How payments reach your own Paystack account",
              "Delivery, staff and inventory set up the way you work",
              "The right plan for your business, with no pressure",
            ].map((t) => (
              <li key={t} className="flex gap-3 text-sm text-ink">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </div>
        <Card>
          <CardBody className="relative p-6 sm:p-8">
            <BookDemoForm demoEnabled={env().DEMO_ENABLED === "true"} planName={planRow?.isActive ? planRow.name : null} />
          </CardBody>
        </Card>
      </div>
    </section>
  );
}
