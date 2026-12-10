/**
 * SAPOK FASHION's back office for the live demo: delivery, team, payments,
 * settings, support and plans. Fictional data; each visitor gets a deep copy.
 * This module must never import src/server/db.
 */
import { DEFAULT_ROLES } from "@/lib/permissions";
import { img } from "@/lib/themes/templates";

const daysAgoIso = (d: number, h = 10) => {
  const t = new Date();
  t.setDate(t.getDate() - d);
  t.setHours(h, (d * 13) % 60, 0, 0);
  return t.toISOString();
};

export type DemoZone = { id: string; name: string; states: string[]; cities: string[]; feeMinor: number; freeOverMinor: number | null; etaMinDays: number; etaMaxDays: number; isActive: boolean };
export type DemoMethod = { id: string; name: string; type: "DELIVERY" | "PICKUP"; description: string | null; surchargeMinor: number; pickupAddress: string | null; instructions: string | null; isActive: boolean; sortOrder: number };
export type DemoRider = { id: string; name: string; phone: string; vehicle: string | null; isActive: boolean };
export type DemoStaffRole = { id: string; name: string; key: string; isSystem: boolean; permissions: string[] };
export type DemoStaff = { id: string; name: string; email: string; isOwner: boolean; status: "ACTIVE" | "INVITED" | "DISABLED"; roleId: string; lastLoginAt: string | null };
export type DemoTicket = { id: string; subject: string; status: "OPEN" | "PENDING" | "RESOLVED" | "CLOSED"; updatedAt: string; messages: { id: string; authorType: string; authorName: string; body: string; createdAt: string }[] };
export type DemoCollection = { id: string; name: string; description: string | null; imageUrl: string | null; isActive: boolean };
export type DemoSettings = {
  name: string;
  tagline: string;
  description: string;
  logoUrl: string;
  faviconUrl: string;
  bannerUrl: string;
  contactEmail: string;
  contactPhone: string;
  whatsapp: string;
  address: string;
  city: string;
  state: string;
  socialLinks: { instagram: string; facebook: string; x: string; tiktok: string; youtube: string };
  businessHours: { day: string; open: string; close: string; closed: boolean }[];
  currency: string;
  timezone: string;
  seoTitle: string;
  seoDescription: string;
  taxRateBps: number;
  taxInclusive: boolean;
  policies: { about: string; privacy: string; terms: string; shipping: string; returns: string; faq: { q: string; a: string }[] };
  isOnline: boolean;
  offlineMessage: string;
};
export type DemoPayment = { publicKey: string; last4: string | null; isEnabled: boolean; verifiedAt: string | null };

export const DEMO_ZONES: DemoZone[] = [
  { id: "z-lagos", name: "Lagos", states: ["Lagos"], cities: [], feeMinor: 2_500_00, freeOverMinor: 100_000_00, etaMinDays: 1, etaMaxDays: 2, isActive: true },
  { id: "z-southwest", name: "South West", states: ["Ogun", "Oyo", "Osun", "Ondo", "Ekiti"], cities: [], feeMinor: 3_500_00, freeOverMinor: null, etaMinDays: 2, etaMaxDays: 4, isActive: true },
  { id: "z-nationwide", name: "Rest of Nigeria", states: ["*"], cities: [], feeMinor: 4_500_00, freeOverMinor: null, etaMinDays: 3, etaMaxDays: 5, isActive: true },
];

export const DEMO_DELIVERY_METHODS: DemoMethod[] = [
  { id: "m-delivery", name: "Home delivery", type: "DELIVERY", description: "Delivered by our riders", surchargeMinor: 0, pickupAddress: null, instructions: null, isActive: true, sortOrder: 0 },
  { id: "m-express", name: "Express (Lagos, same day)", type: "DELIVERY", description: "Order before 12 noon for same-day delivery", surchargeMinor: 1_500_00, pickupAddress: null, instructions: null, isActive: true, sortOrder: 1 },
  { id: "m-pickup", name: "Store pickup", type: "PICKUP", description: "Collect from our Lekki studio", surchargeMinor: 0, pickupAddress: "SAPOK FASHION Studio, Admiralty Way, Lekki", instructions: "Bring your order number. Open Mon–Sat, 10am–6pm.", isActive: true, sortOrder: 2 },
];

export const DEMO_RIDERS: DemoRider[] = [
  { id: "r-musa", name: "Musa Abdullahi", phone: "+234 800 000 0001", vehicle: "Motorbike", isActive: true },
  { id: "r-chidi", name: "Chidi Okonkwo", phone: "+234 800 000 0002", vehicle: "Motorbike", isActive: true },
  { id: "r-segun", name: "Segun Bakare", phone: "+234 800 000 0003", vehicle: "Van", isActive: false },
];

export const DEMO_ROLES: DemoStaffRole[] = DEFAULT_ROLES.map((r) => ({ id: `role-${r.key}`, name: r.name, key: r.key, isSystem: true, permissions: [...r.permissions] }));

export const DEMO_STAFF: DemoStaff[] = [
  { id: "u-tunde", name: "Tunde Bello", email: "demo-vendor@sapokcommerce.demo", isOwner: true, status: "ACTIVE", roleId: "role-owner", lastLoginAt: daysAgoIso(0, 9) },
  { id: "u-kemi", name: "Kemi Adeyemi", email: "kemi@sapokfashion.demo", isOwner: false, status: "ACTIVE", roleId: DEMO_ROLES[1]?.id ?? "role-owner", lastLoginAt: daysAgoIso(1, 16) },
  { id: "u-ifeanyi", name: "Ifeanyi Eze", email: "ifeanyi@sapokfashion.demo", isOwner: false, status: "INVITED", roleId: DEMO_ROLES[DEMO_ROLES.length - 1]?.id ?? "role-owner", lastLoginAt: null },
];

export const DEMO_COLLECTIONS: DemoCollection[] = [
  { id: "col-new", name: "New arrivals", description: "Fresh from the studio this month.", imageUrl: img("1490481651871-ab68de25d43d", 800), isActive: true },
  { id: "col-owambe", name: "Owambe edit", description: "Statement pieces for weddings and parties.", imageUrl: img("1566174053879-31528523f8ae", 800), isActive: true },
];

/** Which products belong to which collection. */
export const DEMO_COLLECTION_PRODUCTS: Record<string, string[]> = {
  "col-new": ["p-ankara-wrap", "p-midi-skirt", "p-crossbody", "p-earrings", "p-leather-jacket"],
  "col-owambe": ["p-agbada", "p-kaftan", "p-heels", "p-watch"],
};

export const DEMO_SETTINGS: DemoSettings = {
  name: "SAPOK FASHION",
  tagline: "Contemporary African fashion, made in Lagos.",
  description: "SAPOK FASHION is a sample store used to demonstrate Oja.",
  logoUrl: "",
  faviconUrl: "",
  bannerUrl: "",
  contactEmail: "hello@sapokfashion.demo",
  contactPhone: "+234 800 000 0000",
  whatsapp: "",
  address: "Admiralty Way",
  city: "Lekki",
  state: "Lagos",
  socialLinks: { instagram: "", facebook: "", x: "", tiktok: "", youtube: "" },
  businessHours: [
    { day: "Monday", open: "10:00", close: "18:00", closed: false },
    { day: "Tuesday", open: "10:00", close: "18:00", closed: false },
    { day: "Wednesday", open: "10:00", close: "18:00", closed: false },
    { day: "Thursday", open: "10:00", close: "18:00", closed: false },
    { day: "Friday", open: "10:00", close: "18:00", closed: false },
    { day: "Saturday", open: "11:00", close: "17:00", closed: false },
    { day: "Sunday", open: "09:00", close: "18:00", closed: true },
  ],
  currency: "NGN",
  timezone: "Africa/Lagos",
  seoTitle: "",
  seoDescription: "",
  taxRateBps: 0,
  taxInclusive: false,
  policies: {
    about: "SAPOK FASHION is a fictional brand created to demonstrate Oja. Products, orders and customers here are sample data.",
    privacy: "",
    terms: "",
    shipping: "Lagos deliveries take 1–2 days (₦2,500, free over ₦100,000). South West takes 2–4 days (₦3,500). Other states take 3–5 days (₦4,500). Store pickup is free.",
    returns: "Unworn items can be returned within 14 days for an exchange or refund.",
    faq: [
      { q: "Is this a real store?", a: "No. SAPOK FASHION is a demo store. No real orders, deliveries or payments happen here." },
      { q: "Which discount codes work?", a: "Try WELCOME10 for 10% off, or FREESHIP for free delivery on orders over ₦30,000." },
    ],
  },
  isOnline: true,
  offlineMessage: "",
};

export const DEMO_PAYMENT: DemoPayment = { publicKey: "pk_test_demo_sapokfashion", last4: "demo", isEnabled: true, verifiedAt: daysAgoIso(20) };

export const DEMO_TICKETS: DemoTicket[] = [
  {
    id: "t-1",
    subject: "How do I add a size guide to my products?",
    status: "PENDING",
    updatedAt: daysAgoIso(2, 15),
    messages: [
      { id: "tm-1", authorType: "vendor_user", authorName: "Tunde Bello", body: "Hi, I'd like customers to see a size guide on my dresses. What's the best way?", createdAt: daysAgoIso(3, 11) },
      { id: "tm-2", authorType: "platform_user", authorName: "Ada (SAPOK)", body: "Hello Tunde! Add a row to the product's Specifications, e.g. \"Size guide: S = UK 8, M = UK 10…\". It shows as a table on the product page. You can also mention it in your store's FAQ.", createdAt: daysAgoIso(2, 15) },
    ],
  },
  {
    id: "t-2",
    subject: "Paystack payout timing",
    status: "CLOSED",
    updatedAt: daysAgoIso(12, 10),
    messages: [
      { id: "tm-3", authorType: "vendor_user", authorName: "Tunde Bello", body: "When will Paystack pay out my sales?", createdAt: daysAgoIso(13, 9) },
      { id: "tm-4", authorType: "platform_user", authorName: "Ada (SAPOK)", body: "Sales go straight to your own Paystack account, and Paystack settles to your bank on its usual schedule (often the next business day). Oja never holds your money.", createdAt: daysAgoIso(12, 10) },
    ],
  },
];

/** The plans as SAPOK sells them (mirrors the seeded plans, 30% launch promo). */
const PROMO_ENDS = "2027-03-31T22:59:59.000Z";
const price = (interval: "MONTHLY" | "QUARTERLY" | "ANNUAL", amountMinor: number) => ({ interval, amountMinor, isActive: true, promoAmountMinor: Math.round(amountMinor * 0.7), promoEndsAt: PROMO_ENDS });
const ents = (on: string[], limits: Record<string, number>) =>
  ["templates.premium", "storefront.advancedCustomization", "analytics.advanced", "discounts", "reviews", "auth.google", "notifications.whatsapp", "domains.custom", "reports.export", "permissions.granular", "support.priority"]
    .map((key) => ({ key, enabled: on.includes(key), limit: null as number | null }))
    .concat(Object.entries(limits).map(([key, limit]) => ({ key, enabled: true, limit })));

export const DEMO_PLANS = [
  { id: "plan-starter", name: "Starter", description: "Everything you need to start selling online.", isCustom: false, currency: "NGN", setupFeeMinor: 0, prices: [price("MONTHLY", 15_000_00), price("QUARTERLY", 42_000_00), price("ANNUAL", 150_000_00)], entitlements: ents(["reports.export"], { "products.max": 50, "staff.max": 1, "storage.mb": 1000 }) },
  {
    id: "plan-business",
    name: "Business",
    description: "Advanced customization, discounts and a growing team.",
    isCustom: false,
    currency: "NGN",
    setupFeeMinor: 0,
    prices: [price("MONTHLY", 35_000_00), price("QUARTERLY", 99_000_00), price("ANNUAL", 350_000_00)],
    entitlements: ents(["templates.premium", "storefront.advancedCustomization", "analytics.advanced", "discounts", "reviews", "auth.google", "notifications.whatsapp", "reports.export"], { "products.max": 1000, "staff.max": 5, "storage.mb": 10_000 }),
  },
  {
    id: "plan-enterprise",
    name: "Enterprise",
    description: "Unlimited scale, custom domains, advanced permissions and priority support.",
    isCustom: false,
    currency: "NGN",
    setupFeeMinor: 0,
    prices: [price("MONTHLY", 75_000_00), price("QUARTERLY", 210_000_00), price("ANNUAL", 750_000_00)],
    entitlements: ents(["templates.premium", "storefront.advancedCustomization", "analytics.advanced", "discounts", "reviews", "auth.google", "notifications.whatsapp", "domains.custom", "reports.export", "permissions.granular", "support.priority"], { "products.max": -1, "staff.max": 25, "storage.mb": 100_000 }),
  },
];

/** The demo store's own plan: Business, so visitors see what the popular plan unlocks. */
export const DEMO_PLAN_ID = "plan-business";

export const DEMO_BILLING_TXNS = [
  { id: "bt-2", at: daysAgoIso(9), plan: "Business · Monthly", periodNote: "Covers until next month", status: "SUCCESS", failureReason: null, receiptNumber: "OJA-R-000214", amountMinor: 24_500_00, currency: "NGN" },
  { id: "bt-1", at: daysAgoIso(39), plan: "Business · Monthly", periodNote: null, status: "SUCCESS", failureReason: null, receiptNumber: "OJA-R-000127", amountMinor: 24_500_00, currency: "NGN" },
];
