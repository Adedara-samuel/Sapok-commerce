import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Clock, FlaskConical } from "lucide-react";
import { env, integrations } from "@/server/env";
import { currentDemoPass } from "@/server/marketing/demo-pass";
import { getPlatformSettings } from "@/server/platform/settings";
import { DEMO_IDENTITIES, DEMO_PASSWORD } from "@/server/demo/fixtures";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { OjaLogo } from "@/components/app/brand";
import { ThemeToggle } from "@/components/app/shell";
import { Card, CardBody, Notice } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { RolePicker, UnlockForm } from "./entry";

/** Depends on the visitor's demo pass and live settings: always render per request, never at build time. */
export const dynamic = "force-dynamic";

export const metadata = { title: "Live demo · Oja", description: "Explore Oja as a store owner and as a shopper." };

export default async function DemoEntryPage({ searchParams }: { searchParams: Promise<{ access?: string }> }) {
  if (env().DEMO_ENABLED !== "true") redirect("/");
  const [{ offer, active, pending, pass }, sp, settings] = await Promise.all([currentDemoPass(), searchParams, getPlatformSettings()]);
  const supportEmail = settings.supportEmail;
  const linkExpired = sp.access === "expired" && !active;
  // "$3 (₦4,170)": priced in dollars, charged in naira by Paystack.
  const usd = `$${(offer.usdCents / 100).toFixed(offer.usdCents % 100 ? 2 : 0)}`;
  const price = `${usd} (${formatMoney(offer.feeMinor, offer.currency)})`;

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="flex h-16 items-center justify-between border-b border-line bg-surface px-4 sm:px-8">
        <Link href="/">
          <OjaLogo suffix="Live demo" />
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild variant="secondary" size="sm">
            <Link href="/book-demo">Book a guided demo</Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mx-auto mb-4 inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1 text-xs font-semibold text-warning">
            <FlaskConical className="size-3.5" /> DEMO MODE · sample data, simulated payments
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">Try Oja with a real store</h1>
          <p className="mt-3 text-ink-2">
            Step into SAPOK FASHION, a sample Lagos fashion brand. Run it as the store owner and shop it as a customer. Everything you do stays in your own private sandbox.
          </p>
        </div>

        {active ? (
          <section className="mt-10">
            {pass?.expiresAt && (
              <p className="mb-6 flex items-center justify-center gap-1.5 text-sm text-muted">
                <CheckCircle2 className="size-4 text-success" /> Your access is active until {formatDate(pass.expiresAt)}.
              </p>
            )}
            <RolePicker identities={{ vendor: DEMO_IDENTITIES.vendor, customer: DEMO_IDENTITIES.customer }} password={DEMO_PASSWORD} />
            <p className="mt-6 text-center text-xs text-muted">Demo accounts only work inside the demo. They can&apos;t access real stores or real SAPOK systems.</p>
          </section>
        ) : (
          <>
          {linkExpired && (
            <Notice tone="warning" title="This demo link has expired or is no longer valid" className="mx-auto mt-8 max-w-4xl">
              If you&apos;ve paid, email <a href={`mailto:${supportEmail}`} className="font-medium underline">{supportEmail}</a> and we&apos;ll send you a new link.
            </Notice>
          )}
          <section className="mx-auto mt-10 grid max-w-4xl gap-6 md:grid-cols-[1fr_380px]">
            <Card>
              <CardBody className="flex flex-col gap-4 p-6">
                <h2 className="font-display text-lg font-semibold text-ink">What you get</h2>
                <ul className="flex flex-col gap-3 text-sm text-ink-2">
                  {[
                    `${offer.days} days of unlimited access to the full live demo`,
                    "The vendor dashboard: products, inventory, orders, customers and store design",
                    "A working storefront with cart, checkout and order tracking",
                    "Store design: switch templates and see your storefront change",
                    "Your own private sandbox you can reset any time",
                  ].map((t) => (
                    <li key={t} className="flex gap-2">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" /> {t}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-muted">Prefer a walkthrough with our team? <Link href="/book-demo" className="font-medium text-brand hover:underline">Book a guided demo</Link>.</p>
                <p className="text-xs text-muted">
                  Prefer to pay by bank transfer? Email <a href={`mailto:${supportEmail}`} className="font-medium text-brand hover:underline">{supportEmail}</a> and we&apos;ll send you a private access link once your payment is confirmed.
                </p>
              </CardBody>
            </Card>
            <Card>
              <CardBody className="p-6">
                <div className="mb-5 text-center">
                  <div className="text-sm text-muted">One-time access</div>
                  <div className="font-display text-3xl font-bold text-ink">{price}</div>
                  <div className="text-xs text-muted">{offer.days} days</div>
                </div>
                {pending && (
                  <Notice tone="info" className="mb-4">
                    <span className="flex items-start gap-2">
                      <Clock className="mt-0.5 size-4 shrink-0" /> We&apos;re still confirming a previous payment. If you completed it, refresh this page in a moment.
                    </span>
                  </Notice>
                )}
                <UnlockForm priceLabel={price} days={offer.days} paymentsReady={integrations().paystackPlatform} />
              </CardBody>
            </Card>
          </section>
          </>
        )}
      </main>
    </div>
  );
}
