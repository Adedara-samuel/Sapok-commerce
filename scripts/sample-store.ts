/**
 * Creates a SAMPLE store in your development database so you can explore the
 * vendor dashboard and storefront with realistic data:
 *   pnpm sample:store
 * Uses the real services (createVendor, createProduct, ...). Safe to re-run:
 * it does nothing if the sample store already exists. Do not run in production.
 */
import { db } from "../src/server/db";
import { createVendor } from "../src/server/platform/vendors";
import { createProduct } from "../src/server/catalog/products";
import { saveZone } from "../src/server/delivery/service";
import { hashPassword } from "../src/server/password";
import { DEMO_CATEGORIES, DEMO_PRODUCTS } from "../src/server/demo/fixtures";

const SLUG = "sample-fashion";
const OWNER_EMAIL = "owner@sample-store.test";
const OWNER_PASSWORD = "SampleStore123";

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Refusing to create sample data in production");
  const existing = await db.tenant.findUnique({ where: { slug: SLUG } });
  if (existing) {
    console.log(`Sample store already exists (${SLUG}).`);
    return;
  }
  const admin = await db.platformUser.findFirst({ where: { role: "SUPER_ADMIN" } });
  if (!admin) throw new Error("Run `pnpm db:seed` first (no Super Admin found)");
  const plan = await db.subscriptionPlan.findUnique({ where: { code: "BUSINESS" } });
  if (!plan) throw new Error("Run `pnpm db:seed` first (no BUSINESS plan)");

  const actor = { type: "platform_user" as const, id: admin.id, name: admin.name };
  const { tenant } = await createVendor(
    { businessName: "Sample Fashion House", ownerName: "Sample Owner", businessEmail: OWNER_EMAIL, phone: "+234 800 000 0000", category: "Fashion & Clothing", description: "A sample store created for local development.", state: "Lagos", city: "Lekki", address: "Admiralty Way", planId: plan.id, subdomain: SLUG, status: "ACTIVE", sendInvitation: false },
    actor,
  );
  await db.vendorUser.updateMany({ where: { tenantId: tenant.id, isOwner: true }, data: { status: "ACTIVE", passwordHash: await hashPassword(OWNER_PASSWORD) } });
  const owner = await db.vendorUser.findFirstOrThrow({ where: { tenantId: tenant.id, isOwner: true } });
  const vendorActor = { type: "vendor_user" as const, id: owner.id, tenantId: tenant.id, name: owner.name };

  const catIds = new Map<string, string>();
  for (const [i, c] of DEMO_CATEGORIES.entries()) {
    const row = await db.category.create({ data: { tenantId: tenant.id, name: c.name, slug: c.slug, imageUrl: c.imageUrl, sortOrder: i } });
    catIds.set(c.id, row.id);
  }
  const brandIds = new Map<string, string>();
  for (const name of ["SAPOK Atelier", "Lagos Line", "Eko Leather"]) {
    const b = await db.brand.create({ data: { tenantId: tenant.id, name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-") } });
    brandIds.set(name, b.id);
  }

  for (const p of DEMO_PRODUCTS) {
    await createProduct(
      tenant.id,
      {
        name: p.name,
        status: p.status,
        shortDescription: p.shortDescription,
        description: p.description,
        specifications: p.specifications,
        categoryId: catIds.get(p.categoryId) ?? null,
        brandId: p.brand ? (brandIds.get(p.brand) ?? null) : null,
        tags: p.tags,
        isFeatured: p.isFeatured,
        options: p.options,
        images: p.images.map((url) => ({ url })),
        variants: p.variants.map((v) => ({ title: v.title, sku: `${v.sku}-S`, optionValues: Object.keys(v.optionValues).length ? v.optionValues : undefined, priceMinor: v.priceMinor, compareAtMinor: v.compareAtMinor, costMinor: v.costMinor, initialStock: v.onHand, lowStockThreshold: v.lowStockThreshold })),
      },
      vendorActor,
    );
  }

  await saveZone(tenant.id, null, { name: "Lagos", states: ["Lagos"], feeMinor: 2_500_00, freeOverMinor: 100_000_00, etaMinDays: 1, etaMaxDays: 2 }, vendorActor);
  await saveZone(tenant.id, null, { name: "Nationwide", states: ["*"], feeMinor: 4_500_00, freeOverMinor: null, etaMinDays: 3, etaMaxDays: 5 }, vendorActor);
  await db.store.update({ where: { tenantId: tenant.id }, data: { tagline: "Contemporary fashion, made in Lagos.", taxRateBps: 0 } });

  const root = process.env.ROOT_DOMAIN ?? "localhost:3000";
  console.log("\nSample store created");
  console.log(`  Storefront:  http://${SLUG}.${root}   (or ${process.env.APP_URL ?? "http://localhost:3000"}/store/${SLUG})`);
  console.log(`  Vendor login: ${process.env.APP_URL ?? "http://localhost:3000"}/vendor/login`);
  console.log(`  Email: ${OWNER_EMAIL}   Password: ${OWNER_PASSWORD}`);
  console.log("  Online payments are off until you add Paystack test keys under Payments.\n");
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
