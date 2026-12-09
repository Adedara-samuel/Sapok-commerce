import Link from "next/link";
import { env } from "@/server/env";
import { getPlatformSettings } from "@/server/platform/settings";
import { OjaLogo } from "@/components/app/brand";
import { SiteHeader } from "./site-header";
import { OjaSplash } from "@/components/app/oja-splash";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const settings = await getPlatformSettings().catch(() => null);
  const demoEnabled = env().DEMO_ENABLED === "true";
  const year = new Date().getFullYear();
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <OjaSplash />
      <SiteHeader demoEnabled={demoEnabled} />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="flex flex-col gap-3">
            <OjaLogo />
            <p className="max-w-xs text-sm text-muted">Ọjà means market. Beautiful online stores for growing Nigerian businesses. A product of <a href="https://sapoktech.xyz" target="_blank" rel="noopener noreferrer" className="font-semibold text-ink-2 underline-offset-2 hover:text-brand hover:underline">SAPOK TECH</a>.</p>
          </div>
          <div>
            <h3 className="eyebrow mb-3">Product</h3>
            <ul className="flex flex-col gap-2 text-sm">
              <li><a href="/features" className="text-ink-2 hover:text-ink">Features</a></li>
              <li><a href="/templates" className="text-ink-2 hover:text-ink">Templates</a></li>
              <li><a href="/pricing" className="text-ink-2 hover:text-ink">Pricing</a></li>
              {demoEnabled && <li><a href="/demo" className="text-ink-2 hover:text-ink">Live demo</a></li>}
            </ul>
          </div>
          <div>
            <h3 className="eyebrow mb-3">Get started</h3>
            <ul className="flex flex-col gap-2 text-sm">
              <li><Link href="/book-demo" className="text-ink-2 hover:text-ink">Book a demo</Link></li>
              <li><Link href="/vendor/login" className="text-ink-2 hover:text-ink">Store sign in</Link></li>
              <li><a href="/faq" className="text-ink-2 hover:text-ink">FAQ</a></li>
            </ul>
          </div>
          <div>
            <h3 className="eyebrow mb-3">Contact</h3>
            <ul className="flex flex-col gap-2 text-sm">
              {settings?.supportEmail && (
                <li>
                  <a href={`mailto:${settings.supportEmail}`} className="text-ink-2 hover:text-ink">
                    {settings.supportEmail}
                  </a>
                </li>
              )}
              <li className="text-ink-2">Lagos, Nigeria</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted sm:flex-row sm:justify-between sm:px-6">
            <span>© {year} <a href="https://sapoktech.xyz" target="_blank" rel="noopener noreferrer" className="font-semibold text-ink-2 underline-offset-2 hover:text-brand hover:underline">SAPOK TECH</a>. All rights reserved.</span>
            <span>Payments to stores are processed by each store&apos;s own Paystack account.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
