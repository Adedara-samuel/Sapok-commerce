import {
  Archivo,
  Barlow_Condensed,
  Cormorant_Garamond,
  DM_Sans,
  Fraunces,
  Inter,
  Libre_Baskerville,
  Manrope,
  Nunito,
  Outfit,
  Playfair_Display,
  Space_Grotesk,
} from "next/font/google";
import type { FontKey } from "@/lib/themes/schema";

/**
 * Storefront font registry. next/font self-hosts the files; a browser only
 * downloads the families the active theme actually uses.
 */
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--sf-inter" });
const dmSans = DM_Sans({ subsets: ["latin"], display: "swap", variable: "--sf-dm-sans" });
const manrope = Manrope({ subsets: ["latin"], display: "swap", variable: "--sf-manrope" });
const outfit = Outfit({ subsets: ["latin"], display: "swap", variable: "--sf-outfit" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], display: "swap", variable: "--sf-space-grotesk" });
const archivo = Archivo({ subsets: ["latin"], display: "swap", variable: "--sf-archivo" });
const nunito = Nunito({ subsets: ["latin"], display: "swap", variable: "--sf-nunito" });
const playfair = Playfair_Display({ subsets: ["latin"], display: "swap", variable: "--sf-playfair" });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], display: "swap", weight: ["400", "500", "600", "700"], variable: "--sf-cormorant" });
const fraunces = Fraunces({ subsets: ["latin"], display: "swap", variable: "--sf-fraunces" });
const baskerville = Libre_Baskerville({ subsets: ["latin"], display: "swap", weight: ["400", "700"], variable: "--sf-baskerville" });
const barlow = Barlow_Condensed({ subsets: ["latin"], display: "swap", weight: ["400", "500", "600", "700", "800"], variable: "--sf-barlow" });

const FONTS: Record<FontKey, { variable: string; cssVar: string }> = {
  inter: { variable: inter.variable, cssVar: "--sf-inter" },
  "dm-sans": { variable: dmSans.variable, cssVar: "--sf-dm-sans" },
  manrope: { variable: manrope.variable, cssVar: "--sf-manrope" },
  outfit: { variable: outfit.variable, cssVar: "--sf-outfit" },
  "space-grotesk": { variable: spaceGrotesk.variable, cssVar: "--sf-space-grotesk" },
  archivo: { variable: archivo.variable, cssVar: "--sf-archivo" },
  nunito: { variable: nunito.variable, cssVar: "--sf-nunito" },
  playfair: { variable: playfair.variable, cssVar: "--sf-playfair" },
  cormorant: { variable: cormorant.variable, cssVar: "--sf-cormorant" },
  fraunces: { variable: fraunces.variable, cssVar: "--sf-fraunces" },
  "libre-baskerville": { variable: baskerville.variable, cssVar: "--sf-baskerville" },
  "barlow-condensed": { variable: barlow.variable, cssVar: "--sf-barlow" },
};

export function storeFonts(heading: FontKey, body: FontKey) {
  const h = FONTS[heading] ?? FONTS.inter;
  const b = FONTS[body] ?? FONTS.inter;
  return {
    className: [h.variable, b.variable].join(" "),
    headingFamily: `var(${h.cssVar}), ui-serif, Georgia, serif`,
    bodyFamily: `var(${b.cssVar}), ui-sans-serif, system-ui, sans-serif`,
  };
}
