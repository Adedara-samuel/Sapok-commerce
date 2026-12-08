/**
 * Storefront theme configuration schema. Vendors can only set values this
 * schema allows: approved section types, enumerated variants, plain-text
 * copy, validated colours and https image URLs. No HTML or JavaScript.
 */
import { z } from "zod";

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour");
const text = (max: number) => z.string().trim().max(max);
const safeUrl = z
  .string()
  .trim()
  .max(500)
  .refine((u) => u === "" || /^https:\/\//.test(u), "Images must be https URLs");
/** Internal storefront links only (no javascript:, no external redirects). */
const internalHref = z
  .string()
  .trim()
  .max(200)
  // A single leading slash only: "//host" is a protocol-relative external URL.
  .refine((h) => h === "" || /^\/(?!\/)[a-zA-Z0-9\-_/?=&.%]*$/.test(h), "Links must be store paths like /shop");

export const FONT_KEYS = [
  "inter", "dm-sans", "manrope", "outfit", "space-grotesk", "archivo", "nunito",
  "playfair", "cormorant", "fraunces", "libre-baskerville", "barlow-condensed",
] as const;
export type FontKey = (typeof FONT_KEYS)[number];

export const FONT_LABEL: Record<FontKey, string> = {
  inter: "Inter",
  "dm-sans": "DM Sans",
  manrope: "Manrope",
  outfit: "Outfit",
  "space-grotesk": "Space Grotesk",
  archivo: "Archivo",
  nunito: "Nunito",
  playfair: "Playfair Display",
  cormorant: "Cormorant Garamond",
  fraunces: "Fraunces",
  "libre-baskerville": "Libre Baskerville",
  "barlow-condensed": "Barlow Condensed",
};

const base = { id: z.string().min(1).max(40), visible: z.boolean().default(true) };

export const heroSection = z.object({
  ...base,
  type: z.literal("hero"),
  variant: z.enum(["editorial", "split", "banner", "minimal", "menu", "technical"]),
  eyebrow: text(60).default(""),
  heading: text(120),
  subheading: text(280).default(""),
  ctaLabel: text(40).default("Shop now"),
  ctaHref: internalHref.default("/shop"),
  secondaryLabel: text(40).default(""),
  secondaryHref: internalHref.default(""),
  imageUrl: safeUrl.default(""),
  align: z.enum(["left", "center"]).default("left"),
});

export const categoryGridSection = z.object({
  ...base,
  type: z.literal("category-grid"),
  heading: text(80).default("Shop by category"),
  /** bubbles: dense round icons on soft colour, marketplace style */
  style: z.enum(["tiles", "circles", "pills", "rooms", "bubbles"]).default("tiles"),
  limit: z.number().int().min(2).max(12).default(6),
});

export const productGridSection = z.object({
  ...base,
  type: z.literal("product-grid"),
  heading: text(80).default("Featured"),
  subheading: text(200).default(""),
  source: z.enum(["featured", "newest", "bestsellers", "on-sale", "category"]).default("featured"),
  categorySlug: text(80).default(""),
  limit: z.number().int().min(2).max(24).default(8),
  columns: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).default(4),
  /** grid, or a swipeable carousel row (marketplace style) */
  layout: z.enum(["grid", "carousel"]).default("grid"),
});

export const collectionFeatureSection = z.object({
  ...base,
  type: z.literal("collection-feature"),
  eyebrow: text(60).default(""),
  heading: text(100),
  text: text(400).default(""),
  imageUrl: safeUrl.default(""),
  ctaLabel: text(40).default("Explore"),
  ctaHref: internalHref.default("/shop"),
  imageSide: z.enum(["left", "right"]).default("left"),
});

export const promoBannerSection = z.object({
  ...base,
  type: z.literal("promo-banner"),
  heading: text(100),
  text: text(240).default(""),
  ctaLabel: text(40).default(""),
  ctaHref: internalHref.default("/shop"),
  imageUrl: safeUrl.default(""),
  tone: z.enum(["primary", "accent", "dark", "light"]).default("primary"),
});

export const lookbookSection = z.object({
  ...base,
  type: z.literal("lookbook"),
  heading: text(80).default("The lookbook"),
  images: z.array(z.object({ url: safeUrl, caption: text(80).default("") })).max(6).default([]),
});

export const valuePropsSection = z.object({
  ...base,
  type: z.literal("value-props"),
  items: z
    .array(
      z.object({
        icon: z.enum(["truck", "shield", "refresh", "sparkles", "leaf", "clock", "award", "headset", "wallet", "box"]),
        title: text(40),
        text: text(120).default(""),
      }),
    )
    .max(4)
    .default([]),
});

export const testimonialsSection = z.object({
  ...base,
  type: z.literal("testimonials"),
  heading: text(80).default("Loved by customers"),
  items: z.array(z.object({ quote: text(280), author: text(60) })).max(6).default([]),
});

export const newsletterSection = z.object({
  ...base,
  type: z.literal("newsletter"),
  heading: text(80).default("Stay in the loop"),
  text: text(200).default(""),
});

export const richTextSection = z.object({
  ...base,
  type: z.literal("rich-text"),
  heading: text(100).default(""),
  body: text(1500).default(""),
  align: z.enum(["left", "center"]).default("center"),
});

export const brandStripSection = z.object({
  ...base,
  type: z.literal("brand-strip"),
  heading: text(80).default("Top brands"),
});

const slide = z.object({
  eyebrow: text(60).default(""),
  heading: text(100),
  subheading: text(200).default(""),
  ctaLabel: text(40).default("Shop now"),
  ctaHref: internalHref.default("/shop"),
  imageUrl: safeUrl.default(""),
});

const tile = z.object({
  title: text(60),
  text: text(100).default(""),
  href: internalHref.default("/shop"),
  imageUrl: safeUrl.default(""),
  tone: z.enum(["primary", "accent", "dark", "light"]).default("light"),
});

/** Marketplace hero: rotating slides, optionally with promo tiles beside them. */
export const heroSliderSection = z.object({
  ...base,
  type: z.literal("hero-slider"),
  slides: z.array(slide).min(1).max(5),
  sideTiles: z.array(tile).max(2).default([]),
  autoplay: z.boolean().default(true),
});

/**
 * On-sale products with a countdown to a vendor-set end time. Stock-left bars
 * and "sold" counts come from real inventory and paid orders, never invented.
 */
export const flashDealsSection = z.object({
  ...base,
  type: z.literal("flash-deals"),
  heading: text(60).default("Flash sales"),
  subheading: text(120).default(""),
  /** ISO date-time; empty = no countdown. The section hides itself once it has passed. */
  endsAt: z
    .string()
    .trim()
    .max(40)
    .refine((v) => v === "" || !Number.isNaN(Date.parse(v)), "Choose a valid end date")
    .default(""),
  limit: z.number().int().min(4).max(24).default(10),
  showStock: z.boolean().default(true),
});

export const dealTilesSection = z.object({
  ...base,
  type: z.literal("deal-tiles"),
  heading: text(80).default(""),
  tiles: z.array(tile).min(1).max(6),
});

export const statsStripSection = z.object({
  ...base,
  type: z.literal("stats-strip"),
  heading: text(80).default(""),
  items: z.array(z.object({ value: text(20), label: text(60) })).max(4).default([]),
});

export const sectionSchema = z.discriminatedUnion("type", [
  heroSliderSection,
  flashDealsSection,
  dealTilesSection,
  statsStripSection,
  heroSection,
  categoryGridSection,
  productGridSection,
  collectionFeatureSection,
  promoBannerSection,
  lookbookSection,
  valuePropsSection,
  testimonialsSection,
  newsletterSection,
  richTextSection,
  brandStripSection,
]);

export type ThemeSection = z.infer<typeof sectionSchema>;
export type SectionType = ThemeSection["type"];

export const themeConfigSchema = z.object({
  colors: z.object({
    primary: hex,
    primaryText: hex,
    accent: hex,
    background: hex,
    surface: hex,
    text: hex,
    muted: hex,
    border: hex,
  }),
  fonts: z.object({ heading: z.enum(FONT_KEYS), body: z.enum(FONT_KEYS) }),
  headingStyle: z.object({
    uppercase: z.boolean().default(false),
    tracking: z.enum(["tight", "normal", "wide"]).default("normal"),
    weight: z.enum(["400", "500", "600", "700", "800"]).default("600"),
  }),
  radius: z.enum(["none", "sm", "md", "lg", "full"]),
  header: z.object({
    /** marketplace: big search, department menu and a mobile tab bar */
    variant: z.enum(["classic", "centered", "minimal", "bold", "marketplace"]),
    sticky: z.boolean().default(true),
    showSearch: z.boolean().default(true),
    navCategoryCount: z.number().int().min(0).max(8).default(4),
  }),
  announcement: z.object({ enabled: z.boolean(), text: text(140).default(""), href: internalHref.default("") }),
  productCard: z.object({
    variant: z.enum(["minimal", "bordered", "overlay", "compact", "spec", "menu", "marketplace"]),
    aspect: z.enum(["portrait", "square", "landscape"]),
    showQuickAdd: z.boolean().default(true),
    showBrand: z.boolean().default(false),
  }),
  productPage: z.object({
    layout: z.enum(["gallery-left", "stacked", "split"]),
    specsLabel: text(40).default("Details"),
    showSpecs: z.boolean().default(true),
    trustNote: text(140).default(""),
  }),
  footer: z.object({ variant: z.enum(["simple", "columns", "bold"]), tagline: text(160).default("") }),
  sections: z.array(sectionSchema).max(20),
});

export type ThemeConfig = z.infer<typeof themeConfigSchema>;

export const SECTION_LABEL: Record<SectionType, string> = {
  hero: "Hero",
  "hero-slider": "Hero slider",
  "flash-deals": "Flash deals",
  "deal-tiles": "Deal tiles",
  "stats-strip": "Stats strip",
  "category-grid": "Category grid",
  "product-grid": "Product grid",
  "collection-feature": "Featured collection",
  "promo-banner": "Promotional banner",
  lookbook: "Lookbook",
  "value-props": "Value propositions",
  testimonials: "Testimonials",
  newsletter: "Newsletter",
  "rich-text": "Text block",
  "brand-strip": "Brand strip",
};

/** Defaults for adding a new section in the editor. */
export function newSection(type: SectionType): ThemeSection {
  const id = `${type}-${Math.random().toString(36).slice(2, 8)}`;
  const raw: Record<SectionType, unknown> = {
    hero: { id, type, variant: "split", heading: "A new season has arrived", subheading: "Discover pieces made to last." },
    "hero-slider": {
      id,
      type,
      slides: [
        { eyebrow: "New in", heading: "Everything you need, one store", subheading: "Shop every department with fast delivery." },
        { eyebrow: "This week", heading: "Deals you'll love", subheading: "Fresh offers every week.", ctaHref: "/shop?sale=1" },
      ],
    },
    "flash-deals": { id, type, endsAt: new Date(Date.now() + 3 * 864e5).toISOString() },
    "deal-tiles": {
      id,
      type,
      tiles: [
        { title: "New arrivals", text: "Just landed", href: "/shop?sort=newest", tone: "primary" },
        { title: "On sale", text: "Up to 50% off", href: "/shop?sale=1", tone: "accent" },
        { title: "Best sellers", text: "Shoppers' favourites", href: "/shop", tone: "dark" },
      ],
    },
    "stats-strip": { id, type, items: [{ value: "24h", label: "Dispatch on most orders" }, { value: "7 days", label: "Easy returns" }] },
    "category-grid": { id, type },
    "product-grid": { id, type },
    "collection-feature": { id, type, heading: "Featured collection" },
    "promo-banner": { id, type, heading: "Limited-time offer", ctaLabel: "Shop the sale" },
    lookbook: { id, type },
    "value-props": {
      id,
      type,
      items: [
        { icon: "truck", title: "Fast delivery", text: "Nationwide shipping" },
        { icon: "shield", title: "Secure checkout", text: "Protected payments" },
        { icon: "refresh", title: "Easy returns", text: "Hassle-free policy" },
      ],
    },
    testimonials: { id, type },
    newsletter: { id, type },
    "rich-text": { id, type, heading: "Our story", body: "Tell customers what makes your business special." },
    "brand-strip": { id, type },
  };
  return sectionSchema.parse(raw[type]);
}
