/**
 * SAPOK FASHION: fictional demo data. Every visitor session gets its own
 * deep copy (see state.ts). Nothing here touches the production database;
 * this module must never import src/server/db.
 */
import { getTemplate, img } from "@/lib/themes/templates";
import type { ThemeConfig } from "@/lib/themes/schema";
import type { OrderStatusKey } from "@/lib/order-status";

export const DEMO_IDENTITIES = {
  admin: { email: "demo-admin@sapokcommerce.demo", name: "Ada Okafor", title: "SAPOK TECH Super Admin" },
  vendor: { email: "demo-vendor@sapokcommerce.demo", name: "Tunde Bello", title: "Owner, SAPOK FASHION" },
  customer: { email: "demo-customer@sapokcommerce.demo", name: "Chioma Nwosu", title: "Shopper" },
} as const;
export const DEMO_PASSWORD = "demo1234";
export type DemoRole = keyof typeof DEMO_IDENTITIES;

export type DemoVariant = { id: string; title: string; optionValues: Record<string, string>; priceMinor: number; compareAtMinor: number | null; costMinor: number | null; sku: string; onHand: number; reserved: number; lowStockThreshold: number };
export type DemoProduct = {
  id: string;
  slug: string;
  name: string;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  categoryId: string;
  brand: string | null;
  shortDescription: string;
  description: string;
  images: string[];
  options: { name: string; values: string[] }[];
  variants: DemoVariant[];
  specifications: { label: string; value: string }[];
  tags: string[];
  isFeatured: boolean;
  createdDaysAgo: number;
  sold: number;
};
export type DemoCustomer = { id: string; name: string; email: string; phone: string; city: string; state: string; joinedDaysAgo: number };
export type DemoOrderItem = { productId: string; variantId: string; name: string; variantTitle: string | null; image: string | null; unitPriceMinor: number; quantity: number };
export type DemoOrder = {
  id: string;
  orderNumber: string;
  customerId: string;
  status: OrderStatusKey;
  paid: boolean;
  fulfilment: "DELIVERY" | "PICKUP";
  items: DemoOrderItem[];
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  couponCode: string | null;
  placedAt: string;
  address: { recipient: string; phone: string; line1: string; area: string; city: string; state: string } | null;
  history: { status: OrderStatusKey; at: string; note: string | null; actor: string }[];
  trackingToken: string;
  riderName: string | null;
  note: string | null;
};
export type DemoVendor = { id: string; businessName: string; slug: string; category: string; owner: string; email: string; status: "ACTIVE" | "PENDING" | "SUSPENDED"; plan: "Starter" | "Business" | "Enterprise"; license: "TRIAL" | "ACTIVE" | "GRACE_PERIOD" | "EXPIRED"; expiresInDays: number; products: number; orders: number; createdDaysAgo: number };

const C = { women: "cat-women", men: "cat-men", shoes: "cat-shoes", bags: "cat-bags", acc: "cat-accessories" };

export const DEMO_CATEGORIES = [
  { id: C.women, name: "Women", slug: "women", imageUrl: img("1515372039744-b8f02a3ae446", 800) },
  { id: C.men, name: "Men", slug: "men", imageUrl: img("1617137968427-85924c800a22", 800) },
  { id: C.shoes, name: "Shoes", slug: "shoes", imageUrl: img("1543163521-1bf539c55dd2", 800) },
  { id: C.bags, name: "Bags", slug: "bags", imageUrl: img("1548036328-c9fa89d128fa", 800) },
  { id: C.acc, name: "Accessories", slug: "accessories", imageUrl: img("1523275335684-37898b6baf30", 800) },
];

export const DEMO_BRANDS = [
  { id: "brand-sapok", name: "SAPOK Atelier", slug: "sapok-atelier", logoUrl: null },
  { id: "brand-lagos", name: "Lagos Line", slug: "lagos-line", logoUrl: null },
  { id: "brand-eko", name: "Eko Leather", slug: "eko-leather", logoUrl: null },
];

let vid = 0;
function sizes(base: string, sizesList: string[], price: number, compare: number | null, cost: number, stock: number[]): DemoVariant[] {
  return sizesList.map((s, i) => ({ id: `${base}-v${++vid}`, title: s, optionValues: { Size: s }, priceMinor: price, compareAtMinor: compare, costMinor: cost, sku: `${base.toUpperCase()}-${s}`, onHand: stock[i] ?? 5, reserved: 0, lowStockThreshold: 3 }));
}
function single(base: string, price: number, compare: number | null, cost: number, stock: number): DemoVariant[] {
  return [{ id: `${base}-v${++vid}`, title: "Default", optionValues: {}, priceMinor: price, compareAtMinor: compare, costMinor: cost, sku: base.toUpperCase(), onHand: stock, reserved: 0, lowStockThreshold: 3 }];
}

const CLOTH = ["S", "M", "L", "XL"];
const SHOE = ["40", "41", "42", "43", "44"];

export const DEMO_PRODUCTS: DemoProduct[] = [
  { id: "p-ankara-wrap", slug: "ankara-wrap-dress", name: "Ankara Wrap Dress", status: "ACTIVE", categoryId: C.women, brand: "SAPOK Atelier", shortDescription: "Hand-finished wax-print cotton with a flattering wrap silhouette.", description: "Cut from breathable wax-print cotton and finished by hand in our Lagos studio.\n\nAdjustable wrap tie, three-quarter sleeves and a midi length that works from brunch to evening.", images: [img("1572804013309-59a88b7e92f1", 1000), img("1595777457583-95e059d581b8", 1000)], options: [{ name: "Size", values: CLOTH }], variants: sizes("ank", CLOTH, 32_000_00, 38_000_00, 14_000_00, [6, 9, 4, 2]), specifications: [{ label: "Fabric", value: "100% cotton wax print" }, { label: "Care", value: "Hand wash cold" }, { label: "Made in", value: "Lagos, Nigeria" }], tags: ["dress", "ankara"], isFeatured: true, createdDaysAgo: 4, sold: 41 },
  { id: "p-linen-shirt", slug: "linen-camp-shirt", name: "Linen Camp Shirt", status: "ACTIVE", categoryId: C.men, brand: "Lagos Line", shortDescription: "Relaxed camp collar in washed linen, made for Lagos heat.", description: "A breathable linen shirt with a relaxed camp collar and coconut buttons.", images: [img("1596755094514-f87e34085b2c", 1000), img("1602810318383-e386cc2a3ccf", 1000)], options: [{ name: "Size", values: CLOTH }], variants: sizes("lin", CLOTH, 18_500_00, null, 7_500_00, [12, 15, 10, 6]), specifications: [{ label: "Fabric", value: "Washed linen" }, { label: "Fit", value: "Relaxed" }], tags: ["shirt", "linen"], isFeatured: true, createdDaysAgo: 12, sold: 64 },
  { id: "p-agbada", slug: "modern-agbada-set", name: "Modern Agbada Set", status: "ACTIVE", categoryId: C.men, brand: "SAPOK Atelier", shortDescription: "Three-piece agbada with contemporary embroidery.", description: "Our signature three-piece agbada: flowing outer robe, tunic and trousers with tonal embroidery.", images: [img("1507679799987-c73779587ccf", 1000), img("1490114538077-0a7f8cb49891", 1000)], options: [{ name: "Size", values: ["M", "L", "XL"] }], variants: sizes("agb", ["M", "L", "XL"], 95_000_00, null, 42_000_00, [3, 2, 1]), specifications: [{ label: "Pieces", value: "Robe, tunic, trousers" }, { label: "Fabric", value: "Cotton damask" }], tags: ["agbada", "traditional"], isFeatured: true, createdDaysAgo: 20, sold: 12 },
  { id: "p-midi-skirt", slug: "pleated-midi-skirt", name: "Pleated Midi Skirt", status: "ACTIVE", categoryId: C.women, brand: "Lagos Line", shortDescription: "Fluid satin pleats that move with you.", description: "Satin-finish pleated skirt with an elasticated waist.", images: [img("1509631179647-0177331693ae", 1000)], options: [{ name: "Size", values: CLOTH }], variants: sizes("skt", CLOTH, 21_000_00, 26_000_00, 8_000_00, [5, 7, 3, 0]), specifications: [{ label: "Length", value: "Midi" }], tags: ["skirt"], isFeatured: false, createdDaysAgo: 2, sold: 18 },
  { id: "p-kaftan", slug: "silk-blend-kaftan", name: "Silk-Blend Kaftan", status: "ACTIVE", categoryId: C.women, brand: "SAPOK Atelier", shortDescription: "An effortless statement for every occasion.", description: "Flowing silk-blend kaftan with hand-beaded neckline.", images: [img("1566174053879-31528523f8ae", 1000), img("1496747611176-843222e1e57c", 1000)], options: [{ name: "Size", values: ["S/M", "L/XL"] }], variants: sizes("kaf", ["S/M", "L/XL"], 45_000_00, null, 19_000_00, [4, 5]), specifications: [{ label: "Fabric", value: "Silk blend" }], tags: ["kaftan"], isFeatured: true, createdDaysAgo: 30, sold: 27 },
  { id: "p-tee", slug: "essential-cotton-tee", name: "Essential Cotton Tee", status: "ACTIVE", categoryId: C.men, brand: "Lagos Line", shortDescription: "Heavyweight cotton, cut for everyday.", description: "Our best-selling heavyweight tee in combed cotton.", images: [img("1521572163474-6864f9cf17ab", 1000), img("1598033129183-c4f50c736f10", 1000)], options: [{ name: "Size", values: CLOTH }], variants: sizes("tee", CLOTH, 9_500_00, null, 3_500_00, [30, 42, 35, 20]), specifications: [{ label: "Weight", value: "240 gsm" }], tags: ["tee", "basics"], isFeatured: false, createdDaysAgo: 45, sold: 132 },
  { id: "p-chinos", slug: "tailored-chinos", name: "Tailored Chinos", status: "ACTIVE", categoryId: C.men, brand: "Lagos Line", shortDescription: "Smart stretch chinos that go anywhere.", description: "Slim-tapered chinos in stretch cotton twill.", images: [img("1624378439575-d8705ad7ae80", 1000)], options: [{ name: "Size", values: ["30", "32", "34", "36"] }], variants: sizes("chn", ["30", "32", "34", "36"], 22_000_00, null, 9_000_00, [6, 10, 8, 4]), specifications: [{ label: "Fit", value: "Slim tapered" }], tags: ["trousers"], isFeatured: false, createdDaysAgo: 15, sold: 36 },
  { id: "p-wide-trousers", slug: "wide-leg-trousers", name: "Wide-Leg Trousers", status: "ACTIVE", categoryId: C.women, brand: "SAPOK Atelier", shortDescription: "High-rise wide legs with a crisp crease.", description: "High-waisted wide-leg trousers with pressed front crease.", images: [img("1594633312681-425c7b97ccd1", 1000)], options: [{ name: "Size", values: CLOTH }], variants: sizes("wlt", CLOTH, 26_000_00, null, 10_000_00, [4, 6, 5, 3]), specifications: [{ label: "Rise", value: "High" }], tags: ["trousers"], isFeatured: false, createdDaysAgo: 9, sold: 22 },
  { id: "p-leather-jacket", slug: "lagos-leather-jacket", name: "Lagos Leather Jacket", status: "ACTIVE", categoryId: C.men, brand: "Eko Leather", shortDescription: "Supple lambskin with a timeless biker cut.", description: "Lambskin leather jacket with asymmetric zip and quilted shoulders.", images: [img("1551028719-00167b16eac5", 1000), img("1591047139829-d91aecb6caea", 1000)], options: [{ name: "Size", values: ["M", "L", "XL"] }], variants: sizes("ljk", ["M", "L", "XL"], 125_000_00, 150_000_00, 60_000_00, [2, 2, 1]), specifications: [{ label: "Leather", value: "Lambskin" }], tags: ["jacket", "leather"], isFeatured: true, createdDaysAgo: 6, sold: 9 },
  { id: "p-sneakers", slug: "white-court-sneakers", name: "White Court Sneakers", status: "ACTIVE", categoryId: C.shoes, brand: "Lagos Line", shortDescription: "Clean leather sneakers for every day.", description: "Minimal leather court sneakers with cushioned insole.", images: [img("1525966222134-fcfa99b8ae77", 1000), img("1600185365483-26d7a4cc7519", 1000)], options: [{ name: "Size", values: SHOE }], variants: sizes("snk", SHOE, 38_000_00, null, 16_000_00, [3, 6, 8, 5, 2]), specifications: [{ label: "Upper", value: "Full-grain leather" }], tags: ["sneakers"], isFeatured: true, createdDaysAgo: 18, sold: 54 },
  { id: "p-heels", slug: "block-heel-sandals", name: "Block Heel Sandals", status: "ACTIVE", categoryId: C.shoes, brand: "Eko Leather", shortDescription: "Comfortable height with a stable block heel.", description: "Leather sandals with a 6 cm block heel and padded straps.", images: [img("1543163521-1bf539c55dd2", 1000)], options: [{ name: "Size", values: ["37", "38", "39", "40", "41"] }], variants: sizes("hel", ["37", "38", "39", "40", "41"], 29_500_00, 34_000_00, 12_000_00, [2, 4, 5, 3, 1]), specifications: [{ label: "Heel", value: "6 cm" }], tags: ["sandals"], isFeatured: false, createdDaysAgo: 11, sold: 31 },
  { id: "p-loafers", slug: "suede-loafers", name: "Suede Loafers", status: "ACTIVE", categoryId: C.shoes, brand: "Eko Leather", shortDescription: "Soft suede loafers, hand-stitched.", description: "Unlined suede loafers with a flexible leather sole.", images: [img("1595950653106-6c9ebd614d3a", 1000)], options: [{ name: "Size", values: SHOE }], variants: sizes("lof", SHOE, 42_000_00, null, 18_000_00, [1, 3, 4, 2, 0]), specifications: [{ label: "Material", value: "Suede" }], tags: ["loafers"], isFeatured: false, createdDaysAgo: 26, sold: 19 },
  { id: "p-tote", slug: "structured-leather-tote", name: "Structured Leather Tote", status: "ACTIVE", categoryId: C.bags, brand: "Eko Leather", shortDescription: "Fits a laptop, looks good doing it.", description: "Structured tote in pebbled leather with an internal laptop sleeve.", images: [img("1584917865442-de89df76afd3", 1000), img("1590874103328-eac38a683ce7", 1000)], options: [], variants: single("tot", 55_000_00, null, 24_000_00, 7), specifications: [{ label: "Dimensions", value: "38 × 30 × 14 cm" }], tags: ["bag", "tote"], isFeatured: true, createdDaysAgo: 8, sold: 23 },
  { id: "p-crossbody", slug: "mini-crossbody-bag", name: "Mini Crossbody Bag", status: "ACTIVE", categoryId: C.bags, brand: "Eko Leather", shortDescription: "The going-out essential.", description: "Compact crossbody with adjustable chain strap.", images: [img("1548036328-c9fa89d128fa", 1000)], options: [], variants: single("crb", 27_000_00, 32_000_00, 11_000_00, 2), specifications: [{ label: "Strap", value: "Adjustable chain" }], tags: ["bag"], isFeatured: false, createdDaysAgo: 3, sold: 15 },
  { id: "p-backpack", slug: "canvas-backpack", name: "Canvas Backpack", status: "ACTIVE", categoryId: C.bags, brand: "Lagos Line", shortDescription: "Waxed canvas, built for the commute.", description: "Water-resistant waxed canvas backpack with leather trim.", images: [img("1553062407-98eeb64c6a62", 1000)], options: [], variants: single("bkp", 34_000_00, null, 14_000_00, 10), specifications: [{ label: "Capacity", value: "22 L" }], tags: ["backpack"], isFeatured: false, createdDaysAgo: 40, sold: 28 },
  { id: "p-watch", slug: "classic-gold-watch", name: "Classic Gold Watch", status: "ACTIVE", categoryId: C.acc, brand: "SAPOK Atelier", shortDescription: "A timeless face on a mesh bracelet.", description: "Gold-tone stainless steel watch with sapphire-coated glass.", images: [img("1523275335684-37898b6baf30", 1000)], options: [], variants: single("wch", 68_000_00, null, 30_000_00, 5), specifications: [{ label: "Case", value: "38 mm stainless steel" }, { label: "Water resistance", value: "5 ATM" }], tags: ["watch"], isFeatured: true, createdDaysAgo: 22, sold: 14 },
  { id: "p-sunglasses", slug: "tortoise-sunglasses", name: "Tortoise Sunglasses", status: "ACTIVE", categoryId: C.acc, brand: "Lagos Line", shortDescription: "UV400 lenses, classic tortoiseshell.", description: "Acetate frames with polarised UV400 lenses.", images: [img("1572635196237-14b3f281503f", 1000)], options: [], variants: single("sun", 15_000_00, null, 5_000_00, 18), specifications: [{ label: "Lenses", value: "Polarised UV400" }], tags: ["sunglasses"], isFeatured: false, createdDaysAgo: 14, sold: 47 },
  { id: "p-earrings", slug: "gold-hoop-earrings", name: "Gold Hoop Earrings", status: "ACTIVE", categoryId: C.acc, brand: "SAPOK Atelier", shortDescription: "Everyday hoops in 18k gold plate.", description: "Lightweight hoops in 18k gold-plated brass.", images: [img("1535632066927-ab7c9ab60908", 1000)], options: [], variants: single("ear", 12_000_00, 15_000_00, 4_000_00, 25), specifications: [{ label: "Finish", value: "18k gold plate" }], tags: ["jewellery"], isFeatured: false, createdDaysAgo: 5, sold: 58 },
  { id: "p-new-blazer", slug: "linen-blazer", name: "Linen Blazer", status: "DRAFT", categoryId: C.men, brand: "SAPOK Atelier", shortDescription: "Coming soon: unstructured linen blazer.", description: "Unstructured linen blazer (draft, not yet visible to shoppers).", images: [img("1520975954732-35dd22299614", 1000)], options: [{ name: "Size", values: ["M", "L", "XL"] }], variants: sizes("blz", ["M", "L", "XL"], 58_000_00, null, 25_000_00, [0, 0, 0]), specifications: [], tags: ["blazer"], isFeatured: false, createdDaysAgo: 1, sold: 0 },
];

export const DEMO_CUSTOMERS: DemoCustomer[] = [
  { id: "c-chioma", name: "Chioma Nwosu", email: "demo-customer@sapokcommerce.demo", phone: "+234 803 000 1101", city: "Lekki", state: "Lagos", joinedDaysAgo: 40 },
  { id: "c-emeka", name: "Emeka Obi", email: "emeka.obi@example.com", phone: "+234 803 000 1102", city: "Ikeja", state: "Lagos", joinedDaysAgo: 35 },
  { id: "c-fatima", name: "Fatima Bello", email: "fatima.bello@example.com", phone: "+234 803 000 1103", city: "Wuse", state: "Federal Capital Territory", joinedDaysAgo: 30 },
  { id: "c-tolu", name: "Tolu Adeyemi", email: "tolu.adeyemi@example.com", phone: "+234 803 000 1104", city: "Ibadan", state: "Oyo", joinedDaysAgo: 22 },
  { id: "c-ngozi", name: "Ngozi Eze", email: "ngozi.eze@example.com", phone: "+234 803 000 1105", city: "Enugu", state: "Enugu", joinedDaysAgo: 18 },
  { id: "c-ibrahim", name: "Ibrahim Musa", email: "ibrahim.musa@example.com", phone: "+234 803 000 1106", city: "Kano", state: "Kano", joinedDaysAgo: 12 },
  { id: "c-amaka", name: "Amaka Okeke", email: "amaka.okeke@example.com", phone: "+234 803 000 1107", city: "Port Harcourt", state: "Rivers", joinedDaysAgo: 7 },
  { id: "c-david", name: "David Johnson", email: "david.johnson@example.com", phone: "+234 803 000 1108", city: "Yaba", state: "Lagos", joinedDaysAgo: 3 },
];

export const DEMO_VENDORS: DemoVendor[] = [
  { id: "v-fashion", businessName: "SAPOK FASHION", slug: "sapok-fashion", category: "Fashion & Clothing", owner: "Tunde Bello", email: "demo-vendor@sapokcommerce.demo", status: "ACTIVE", plan: "Business", license: "ACTIVE", expiresInDays: 24, products: 19, orders: 14, createdDaysAgo: 60 },
  { id: "v-gadget", businessName: "Gadget Hub NG", slug: "gadget-hub", category: "Electronics & Gadgets", owner: "Kunle Ajayi", email: "kunle@example.com", status: "ACTIVE", plan: "Enterprise", license: "ACTIVE", expiresInDays: 210, products: 142, orders: 380, createdDaysAgo: 140 },
  { id: "v-glow", businessName: "Glow by Zainab", slug: "glow-by-zainab", category: "Beauty & Personal Care", owner: "Zainab Yusuf", email: "zainab@example.com", status: "ACTIVE", plan: "Starter", license: "TRIAL", expiresInDays: 9, products: 18, orders: 6, createdDaysAgo: 5 },
  { id: "v-mama", businessName: "Mama Put Kitchen", slug: "mama-put-kitchen", category: "Food & Restaurant", owner: "Bisi Adebayo", email: "bisi@example.com", status: "ACTIVE", plan: "Starter", license: "GRACE_PERIOD", expiresInDays: -3, products: 24, orders: 211, createdDaysAgo: 90 },
  { id: "v-home", businessName: "Casa Interiors", slug: "casa-interiors", category: "Furniture & Home", owner: "Ifeanyi Okafor", email: "ifeanyi@example.com", status: "PENDING", plan: "Business", license: "TRIAL", expiresInDays: 14, products: 0, orders: 0, createdDaysAgo: 1 },
  { id: "v-kicks", businessName: "Kicks Arena", slug: "kicks-arena", category: "Sportswear", owner: "Segun Ola", email: "segun@example.com", status: "SUSPENDED", plan: "Starter", license: "EXPIRED", expiresInDays: -40, products: 33, orders: 57, createdDaysAgo: 200 },
];

export const DEMO_PLANS = [
  { name: "Starter", monthlyMinor: 15_000_00, trialDays: 14, products: "100", staff: "2", features: ["Core storefront", "Order management", "Report exports"] },
  { name: "Business", monthlyMinor: 35_000_00, trialDays: 14, products: "1,000", staff: "10", features: ["Premium templates", "Advanced customization", "Discounts", "Advanced analytics"] },
  { name: "Enterprise", monthlyMinor: 90_000_00, trialDays: 0, products: "Unlimited", staff: "Unlimited", features: ["Everything in Business", "Custom domains", "Granular permissions", "Priority support"] },
];

/** Order seed rows: [customer, [productId, variantIndex, qty][], status, daysAgo, paid] */
export const DEMO_ORDER_SEED: [string, [string, number, number][], OrderStatusKey, number, boolean][] = [
  ["c-chioma", [["p-ankara-wrap", 1, 1], ["p-earrings", 0, 1]], "DELIVERED", 26, true],
  ["c-emeka", [["p-linen-shirt", 2, 2]], "DELIVERED", 24, true],
  ["c-fatima", [["p-kaftan", 0, 1]], "DELIVERED", 20, true],
  ["c-tolu", [["p-sneakers", 2, 1], ["p-tee", 1, 2]], "DELIVERED", 17, true],
  ["c-ngozi", [["p-tote", 0, 1]], "DELIVERED", 14, true],
  ["c-ibrahim", [["p-agbada", 1, 1]], "IN_TRANSIT", 6, true],
  ["c-amaka", [["p-heels", 2, 1], ["p-crossbody", 0, 1]], "DISPATCHED", 4, true],
  ["c-chioma", [["p-watch", 0, 1]], "PACKAGED", 3, true],
  ["c-david", [["p-chinos", 1, 1], ["p-tee", 2, 1]], "PROCESSING", 2, true],
  ["c-emeka", [["p-sunglasses", 0, 2]], "CONFIRMED", 1, true],
  ["c-fatima", [["p-wide-trousers", 1, 1]], "CONFIRMED", 0, true],
  ["c-tolu", [["p-leather-jacket", 0, 1]], "PENDING_PAYMENT", 0, false],
  ["c-ngozi", [["p-midi-skirt", 0, 1]], "CANCELLED", 9, false],
  ["c-amaka", [["p-backpack", 0, 1]], "DELIVERED", 11, true],
];

export function demoTheme(): ThemeConfig {
  const base = getTemplate("atelier").config;
  return {
    ...base,
    announcement: { enabled: true, text: "Demo store · Free delivery in Lagos on orders over ₦100,000", href: "/shop" },
    sections: base.sections.map((s) =>
      s.type === "hero" ? { ...s, eyebrow: "SAPOK FASHION", heading: "Made in Lagos, worn everywhere", subheading: "Contemporary African fashion, tailored in our Lagos studio.", imageUrl: img("1490481651871-ab68de25d43d") } : s,
    ),
  };
}
