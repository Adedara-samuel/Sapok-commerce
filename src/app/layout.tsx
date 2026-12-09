import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import { BRAND } from "@/lib/brand";
import "./globals.css";

/**
 * Oja type system:
 *   Bricolage Grotesque: display (headlines, key numbers). Modern with a little play: market energy.
 *   Plus Jakarta Sans:   text and UI. Warm, open and very readable at small sizes.
 *   JetBrains Mono:      codes, references, keys.
 * Vendor storefronts use their own theme fonts and are unaffected.
 */
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

const description = "Oja gives every business a beautiful online store: products, orders, payments, delivery and reviews in one place. By SAPOK TECH.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: { default: `${BRAND.full} · ${BRAND.tagline}`, template: `%s · ${BRAND.name}` },
  description,
  applicationName: BRAND.name,
  openGraph: { type: "website", siteName: BRAND.full, title: `${BRAND.full} · ${BRAND.tagline}`, description },
  twitter: { card: "summary_large_image", title: `${BRAND.full} · ${BRAND.tagline}`, description },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0f0d" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
