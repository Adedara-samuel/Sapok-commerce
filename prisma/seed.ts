/**
 * Production-safe bootstrap seed:
 *   - the first SAPOK Super Admin (password from env, or generated and printed ONCE)
 *   - default subscription plans with configurable entitlements
 *   - default platform settings
 * It does NOT create vendors, products or any business data.
 *
 *   pnpm db:seed
 */
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import { randomBytes } from "node:crypto";

const db = new PrismaClient();
const ARGON = { memoryCost: 19_456, timeCost: 2, parallelism: 1, outputLen: 32 } as const;

type Ent = { key: string; enabled: boolean; limit: number | null };

const PLANS: {
  code: string; name: string; description: string; sortOrder: number; trialDays: number; setupFeeMinor: number;
  prices: { interval: "MONTHLY" | "QUARTERLY" | "ANNUAL"; amountMinor: number }[];
  entitlements: Ent[];
}[] = [
  {
    code: "STARTER",
    name: "Starter",
    description: "Everything you need to start selling online.",
    sortOrder: 1,
    trialDays: 14,
    setupFeeMinor: 0,
    prices: [
      { interval: "MONTHLY", amountMinor: 15_000_00 },
      { interval: "QUARTERLY", amountMinor: 42_000_00 },
      { interval: "ANNUAL", amountMinor: 150_000_00 },
    ],
    entitlements: [
      { key: "products.max", enabled: true, limit: 50 },
      { key: "staff.max", enabled: true, limit: 1 },
      { key: "storage.mb", enabled: true, limit: 1000 },
      { key: "templates.premium", enabled: false, limit: null },
      { key: "storefront.advancedCustomization", enabled: false, limit: null },
      { key: "analytics.advanced", enabled: false, limit: null },
      { key: "discounts", enabled: false, limit: null },
      { key: "reviews", enabled: false, limit: null },
      { key: "auth.google", enabled: false, limit: null },
      { key: "notifications.whatsapp", enabled: false, limit: null },
      { key: "domains.custom", enabled: false, limit: null },
      { key: "reports.export", enabled: true, limit: null },
      { key: "permissions.granular", enabled: false, limit: null },
      { key: "support.priority", enabled: false, limit: null },
    ],
  },
  {
    code: "BUSINESS",
    name: "Business",
    description: "Advanced customization, discounts and a growing team.",
    sortOrder: 2,
    trialDays: 14,
    setupFeeMinor: 0,
    prices: [
      { interval: "MONTHLY", amountMinor: 35_000_00 },
      { interval: "QUARTERLY", amountMinor: 99_000_00 },
      { interval: "ANNUAL", amountMinor: 350_000_00 },
    ],
    entitlements: [
      { key: "products.max", enabled: true, limit: 1000 },
      { key: "staff.max", enabled: true, limit: 5 },
      { key: "storage.mb", enabled: true, limit: 10_000 },
      { key: "templates.premium", enabled: true, limit: null },
      { key: "storefront.advancedCustomization", enabled: true, limit: null },
      { key: "analytics.advanced", enabled: true, limit: null },
      { key: "discounts", enabled: true, limit: null },
      { key: "reviews", enabled: true, limit: null },
      { key: "auth.google", enabled: true, limit: null },
      { key: "notifications.whatsapp", enabled: true, limit: null },
      { key: "domains.custom", enabled: false, limit: null },
      { key: "reports.export", enabled: true, limit: null },
      { key: "permissions.granular", enabled: false, limit: null },
      { key: "support.priority", enabled: false, limit: null },
    ],
  },
  {
    code: "ENTERPRISE",
    name: "Enterprise",
    description: "Unlimited scale, custom domains, advanced permissions and priority support.",
    sortOrder: 3,
    trialDays: 14,
    setupFeeMinor: 0,
    prices: [
      { interval: "MONTHLY", amountMinor: 75_000_00 },
      { interval: "QUARTERLY", amountMinor: 210_000_00 },
      { interval: "ANNUAL", amountMinor: 750_000_00 },
    ],
    entitlements: [
      { key: "products.max", enabled: true, limit: -1 },
      { key: "staff.max", enabled: true, limit: 25 },
      { key: "storage.mb", enabled: true, limit: 100_000 },
      { key: "templates.premium", enabled: true, limit: null },
      { key: "storefront.advancedCustomization", enabled: true, limit: null },
      { key: "analytics.advanced", enabled: true, limit: null },
      { key: "discounts", enabled: true, limit: null },
      { key: "reviews", enabled: true, limit: null },
      { key: "auth.google", enabled: true, limit: null },
      { key: "notifications.whatsapp", enabled: true, limit: null },
      { key: "domains.custom", enabled: true, limit: null },
      { key: "reports.export", enabled: true, limit: null },
      { key: "permissions.granular", enabled: true, limit: null },
      { key: "support.priority", enabled: true, limit: null },
    ],
  },
];

async function main() {
  const email = (process.env.SEED_SUPER_ADMIN_EMAIL ?? "admin@sapoktech.xyz").toLowerCase();
  const existing = await db.platformUser.findUnique({ where: { email } });
  if (!existing) {
    const generated = !process.env.SEED_SUPER_ADMIN_PASSWORD;
    const password = process.env.SEED_SUPER_ADMIN_PASSWORD || `${randomBytes(12).toString("base64url")}Aa1`;
    await db.platformUser.create({
      data: { email, name: process.env.SEED_SUPER_ADMIN_NAME ?? "SAPOK Super Admin", passwordHash: await hash(password, ARGON), role: "SUPER_ADMIN" },
    });
    console.log(`✔ Super Admin created: ${email}`);
    if (generated) console.log(`  Generated password (shown once — store it securely): ${password}`);
  } else {
    console.log(`• Super Admin ${email} already exists (unchanged)`);
  }

  const LAUNCH_PROMO_PERCENT = 30;
  const LAUNCH_PROMO_ENDS = new Date("2027-03-31T22:59:59Z"); // 31 March 2027, 11:59 pm Lagos time
  for (const p of PLANS) {
    const plan = await db.subscriptionPlan.upsert({
      where: { code: p.code },
      create: { code: p.code, name: p.name, description: p.description, sortOrder: p.sortOrder, trialDays: p.trialDays, setupFeeMinor: p.setupFeeMinor },
      update: {},
    });
    for (const price of p.prices) {
      // Launch promo: 30% off every interval until LAUNCH_PROMO_ENDS. Edit or remove it in Admin → Plans.
      const promo = { promoAmountMinor: Math.round((price.amountMinor * (100 - LAUNCH_PROMO_PERCENT)) / 100), promoEndsAt: LAUNCH_PROMO_ENDS };
      await db.planPrice.upsert({ where: { planId_interval: { planId: plan.id, interval: price.interval } }, create: { planId: plan.id, ...price, ...promo }, update: {} });
    }
    for (const e of p.entitlements) {
      await db.planEntitlement.upsert({ where: { planId_key: { planId: plan.id, key: e.key } }, create: { planId: plan.id, ...e }, update: {} });
    }
    console.log(`✔ Plan ${p.name}`);
  }

  await db.platformSetting.upsert({ where: { key: "platform" }, create: { key: "platform", value: {} }, update: {} });
  console.log("✔ Platform settings initialised");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
