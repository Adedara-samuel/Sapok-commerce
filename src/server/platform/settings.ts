import "server-only";
import { z } from "zod";
import { db } from "../db";

/** Non-secret platform settings stored in PlatformSetting rows. Secrets stay in environment variables. */
export const platformSettingsSchema = z.object({
  platformName: z.string().min(2).max(60).default("Oja by SAPOK"),
  platformLogoUrl: z.string().max(500).default(""),
  supportEmail: z.string().email().or(z.literal("")).default("sapoktech.c@gmail.com"),
  defaultCurrency: z.string().length(3).default("NGN"),
  supportedCurrencies: z.array(z.string().length(3)).default(["NGN"]),
  defaultCountry: z.string().length(2).default("NG"),
  supportedCountries: z.array(z.string().length(2)).default(["NG"]),
  defaultTimezone: z.string().default("Africa/Lagos"),
  defaultTaxRateBps: z.number().int().min(0).max(5000).default(750),
  graceDays: z.number().int().min(0).max(60).default(7),
  defaultTrialDays: z.number().int().min(0).max(90).default(14),
  renewalReminderDays: z.array(z.number().int().min(1).max(60)).default([7, 3, 1]),
  maxRenewalAttempts: z.number().int().min(1).max(10).default(3),
  vendorApprovalRequired: z.boolean().default(true),
  allowVendorSelfSignup: z.boolean().default(false),
  maintenanceMode: z.boolean().default(false),
  maintenanceMessage: z.string().max(240).default("We're performing scheduled maintenance and will be back shortly."),
  demoPaywallEnabled: z.boolean().default(true),
  /** Legacy naira fee; the demo is now priced in US dollars (below) and charged in naira. */
  demoAccessFeeMinor: z.number().int().min(0).max(100_000_000).default(5_000_00),
  /** Demo price in US cents (300 = $3). Paystack charges the naira equivalent at usdToNgnRate. */
  demoAccessFeeUsdCents: z.number().int().min(0).max(100_000).default(300),
  /** Naira per US dollar used to convert the demo price. Update it when the market moves. */
  usdToNgnRate: z.number().min(1).max(100_000).default(1390),
  demoAccessDays: z.number().int().min(1).max(90).default(7),
  notifyEmail: z.boolean().default(true),
  notifyWhatsapp: z.boolean().default(false),
});

export type PlatformSettings = z.infer<typeof platformSettingsSchema>;

const KEY = "platform";

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const row = await db.platformSetting.findUnique({ where: { key: KEY } });
  return platformSettingsSchema.parse(row?.value ?? {});
}

export async function savePlatformSettings(input: Partial<PlatformSettings>, actorId: string) {
  const current = await getPlatformSettings();
  const next = platformSettingsSchema.parse({ ...current, ...input });
  await db.platformSetting.upsert({
    where: { key: KEY },
    create: { key: KEY, value: next, updatedBy: actorId },
    update: { value: next, updatedBy: actorId },
  });
  return next;
}
