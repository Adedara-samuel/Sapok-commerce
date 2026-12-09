import "server-only";
import { requireFeature } from "../entitlements/service";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { Errors } from "../errors";
import { audit } from "../audit";
import type { VendorCtx } from "../auth/vendor";
import { encryptSecret } from "../crypto";
import { env, integrations } from "../env";

const url = z.string().trim().url().max(500).optional().or(z.literal(""));
const social = z.string().trim().max(200).optional().or(z.literal(""));

export const storeSettingsInput = z.object({
  name: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(160).optional().or(z.literal("")),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  logoUrl: url,
  faviconUrl: url,
  bannerUrl: url,
  contactEmail: z.string().trim().email().optional().or(z.literal("")),
  contactPhone: z.string().trim().max(30).optional().or(z.literal("")),
  whatsapp: z.string().trim().max(30).optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  state: z.string().trim().max(40).optional().or(z.literal("")),
  socialLinks: z.object({ instagram: social, facebook: social, x: social, tiktok: social, youtube: social }).default({}),
  businessHours: z.array(z.object({ day: z.string(), open: z.string().max(5), close: z.string().max(5), closed: z.boolean() })).max(7).default([]),
  currency: z.string().length(3),
  timezone: z.string().min(3).max(60),
  seoTitle: z.string().trim().max(70).optional().or(z.literal("")),
  seoDescription: z.string().trim().max(170).optional().or(z.literal("")),
  taxRateBps: z.number().int().min(0).max(5000).default(0),
  taxInclusive: z.boolean().default(false),
});

export const policiesInput = z.object({
  about: z.string().trim().max(5000).optional().or(z.literal("")),
  privacy: z.string().trim().max(10000).optional().or(z.literal("")),
  terms: z.string().trim().max(10000).optional().or(z.literal("")),
  shipping: z.string().trim().max(5000).optional().or(z.literal("")),
  returns: z.string().trim().max(5000).optional().or(z.literal("")),
  faq: z.array(z.object({ q: z.string().trim().min(2).max(200), a: z.string().trim().min(2).max(1000) })).max(30).default([]),
});

const actorOf = (ctx: VendorCtx) => ({ type: "vendor_user" as const, id: ctx.user.id, tenantId: ctx.tenant.id });

export async function saveStoreSettings(ctx: VendorCtx, raw: z.input<typeof storeSettingsInput>) {
  const s = storeSettingsInput.parse(raw);
  const blankToNull = (v?: string) => (v ? v : null);
  await db.store.update({
    where: { tenantId: ctx.tenant.id },
    data: {
      name: s.name,
      tagline: blankToNull(s.tagline),
      description: blankToNull(s.description),
      logoUrl: blankToNull(s.logoUrl),
      faviconUrl: blankToNull(s.faviconUrl),
      bannerUrl: blankToNull(s.bannerUrl),
      contactEmail: blankToNull(s.contactEmail),
      contactPhone: blankToNull(s.contactPhone),
      whatsapp: blankToNull(s.whatsapp),
      address: blankToNull(s.address),
      city: blankToNull(s.city),
      state: blankToNull(s.state),
      socialLinks: Object.fromEntries(Object.entries(s.socialLinks).filter(([, v]) => v)) as Prisma.InputJsonValue,
      businessHours: s.businessHours as Prisma.InputJsonValue,
      currency: s.currency,
      timezone: s.timezone,
      seoTitle: blankToNull(s.seoTitle),
      seoDescription: blankToNull(s.seoDescription),
      taxRateBps: s.taxRateBps,
      taxInclusive: s.taxInclusive,
    },
  });
  await audit({ actor: actorOf(ctx), action: "store.settings_updated", entityType: "Store", entityId: ctx.tenant.id });
}

export async function savePolicies(ctx: VendorCtx, raw: z.input<typeof policiesInput>) {
  const p = policiesInput.parse(raw);
  await db.store.update({ where: { tenantId: ctx.tenant.id }, data: { policies: p as Prisma.InputJsonValue } });
  await audit({ actor: actorOf(ctx), action: "store.policies_updated", entityType: "Store", entityId: ctx.tenant.id });
}

export async function setStoreOnline(ctx: VendorCtx, isOnline: boolean, offlineMessage?: string) {
  await db.store.update({ where: { tenantId: ctx.tenant.id }, data: { isOnline, offlineMessage: offlineMessage?.slice(0, 240) || null } });
  await audit({ actor: actorOf(ctx), action: isOnline ? "store.online" : "store.offline", entityType: "Store", entityId: ctx.tenant.id });
}

export const paymentConfigInput = z.object({
  publicKey: z.string().trim().regex(/^pk_(test|live)_[A-Za-z0-9]+$/, "Paste your Paystack public key (pk_test_… or pk_live_…)"),
  secretKey: z.string().trim().regex(/^sk_(test|live)_[A-Za-z0-9]+$/, "Paste your Paystack secret key (sk_test_… or sk_live_…)").optional().or(z.literal("")),
  isEnabled: z.boolean().default(true),
});

/**
 * Save the vendor's OWN Paystack credentials. The secret is verified against
 * Paystack, then encrypted (AES-256-GCM) before storage and never sent back to the browser.
 */
export async function savePaymentConfig(ctx: VendorCtx, raw: z.input<typeof paymentConfigInput>, verifyFetch: typeof fetch = fetch) {
  const input = paymentConfigInput.parse(raw);
  if (!integrations().encryption) throw Errors.integration("Secure credential storage is not configured on this server (ENCRYPTION_KEY).");
  const tenantId = ctx.tenant.id;
  const existing = await db.storePaymentConfig.findUnique({ where: { tenantId_provider: { tenantId, provider: "paystack" } } });
  if (!input.secretKey && !existing?.secretKeyEnc) throw Errors.validation("Enter your secret key", { fields: { secretKey: "Required" } });

  const mode = input.publicKey.startsWith("pk_live_") ? "live" : "test";
  if (input.secretKey && !input.secretKey.startsWith(`sk_${mode}_`)) throw Errors.validation("Public and secret keys must both be test or both be live keys");

  let verifiedAt = existing?.verifiedAt ?? null;
  if (input.secretKey) {
    // Validate the key with a harmless authenticated call.
    const res = await verifyFetch(`${env().PAYSTACK_BASE_URL}/balance`, { headers: { Authorization: `Bearer ${input.secretKey}` }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (!res) throw Errors.integration("Couldn't reach Paystack to verify your key. Try again shortly.");
    if (res.status === 401) throw Errors.validation("Paystack rejected this secret key", { fields: { secretKey: "Invalid key" } });
    if (!res.ok) throw Errors.integration(`Paystack returned HTTP ${res.status} while verifying your key`);
    verifiedAt = new Date();
  }

  await db.storePaymentConfig.upsert({
    where: { tenantId_provider: { tenantId, provider: "paystack" } },
    create: {
      tenantId,
      provider: "paystack",
      isEnabled: input.isEnabled,
      publicKey: input.publicKey,
      secretKeyEnc: input.secretKey ? encryptSecret(input.secretKey) : null,
      secretKeyLast4: input.secretKey ? input.secretKey.slice(-4) : null,
      isTestMode: mode === "test",
      verifiedAt,
    },
    update: {
      isEnabled: input.isEnabled,
      publicKey: input.publicKey,
      isTestMode: mode === "test",
      verifiedAt,
      ...(input.secretKey ? { secretKeyEnc: encryptSecret(input.secretKey), secretKeyLast4: input.secretKey.slice(-4) } : {}),
    },
  });
  await audit({ actor: actorOf(ctx), action: "payments.config_updated", entityType: "StorePaymentConfig", summary: `Paystack ${mode} keys ${input.secretKey ? "updated" : "settings changed"}` });
  return { mode };
}

export async function getPaymentConfigSafe(tenantId: string) {
  const c = await db.storePaymentConfig.findUnique({ where: { tenantId_provider: { tenantId, provider: "paystack" } } });
  return c
    ? { isEnabled: c.isEnabled, publicKey: c.publicKey, hasSecret: Boolean(c.secretKeyEnc), secretKeyLast4: c.secretKeyLast4, isTestMode: c.isTestMode, verifiedAt: c.verifiedAt }
    : null;
}

/** Vendor switch for WhatsApp order updates to shoppers. */
export async function setWhatsappUpdates(ctx: VendorCtx, enabled: boolean) {
  if (enabled && !integrations().whatsappLive) throw Errors.validation("WhatsApp order updates are coming soon");
  if (enabled) await requireFeature(ctx.tenant.id, "notifications.whatsapp");
  await db.store.update({ where: { tenantId: ctx.tenant.id }, data: { whatsappUpdates: enabled } });
  await audit({ actor: actorOf(ctx), action: enabled ? "store.whatsapp_on" : "store.whatsapp_off", entityType: "Store", entityId: ctx.tenant.id, summary: enabled ? "Turned on WhatsApp order updates" : "Turned off WhatsApp order updates" });
}
