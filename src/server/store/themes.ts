import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { Errors } from "../errors";
import { audit } from "../audit";
import type { VendorCtx } from "../auth/vendor";
import { getTenantEntitlements } from "../entitlements/service";
import { themeConfigSchema, type ThemeConfig } from "@/lib/themes/schema";
import { getTemplate, TEMPLATE_BY_KEY } from "@/lib/themes/templates";

/**
 * Theme management. Switching templates only changes presentation — products,
 * orders, customers and settings are untouched. Draft edits never affect the
 * live storefront until published; each publish creates an immutable version.
 */

const actorOf = (ctx: VendorCtx) => ({ type: "vendor_user" as const, id: ctx.user.id, tenantId: ctx.tenant.id });

export async function getActiveTheme(tenantId: string) {
  const store = await db.store.findUnique({ where: { tenantId }, select: { activeThemeId: true } });
  if (!store?.activeThemeId) return null;
  return db.storeTheme.findFirst({ where: { id: store.activeThemeId, tenantId }, include: { versions: { orderBy: { version: "desc" }, take: 10 } } });
}

export async function applyTemplate(ctx: VendorCtx, templateKey: string, opts: { keepCustomizations?: boolean } = {}) {
  const tenantId = ctx.tenant.id;
  const tpl = TEMPLATE_BY_KEY.get(templateKey);
  if (!tpl) throw Errors.validation("Unknown template");
  if (tpl.premium) {
    const ents = await getTenantEntitlements(tenantId);
    if (!ents["templates.premium"].enabled) throw Errors.entitlement(`${tpl.name} is a premium template. Upgrade your plan to use it.`);
  }
  const theme = await db.$transaction(async (tx) => {
    const existing = await tx.storeTheme.findUnique({ where: { tenantId_templateKey: { tenantId, templateKey } } });
    const config = (existing && opts.keepCustomizations ? existing.draftConfig : tpl.config) as Prisma.InputJsonValue;
    const t = existing
      ? await tx.storeTheme.update({ where: { id: existing.id }, data: { draftConfig: config, publishedConfig: config, publishedAt: new Date() } })
      : await tx.storeTheme.create({ data: { tenantId, templateKey, name: tpl.name, draftConfig: config, publishedConfig: config, publishedAt: new Date() } });
    const last = await tx.storeThemeVersion.findFirst({ where: { themeId: t.id }, orderBy: { version: "desc" } });
    await tx.storeThemeVersion.create({ data: { themeId: t.id, tenantId, version: (last?.version ?? 0) + 1, config, publishedBy: ctx.user.id } });
    await tx.store.update({ where: { tenantId }, data: { activeThemeId: t.id } });
    return t;
  });
  await audit({ actor: actorOf(ctx), action: "theme.applied", entityType: "StoreTheme", entityId: theme.id, summary: tpl.name });
  return theme;
}

/** Enforce plan limits on customization (basic plans can edit copy, colours, logo — not structure). */
async function enforceCustomizationEntitlement(tenantId: string, before: ThemeConfig, after: ThemeConfig) {
  const ents = await getTenantEntitlements(tenantId);
  if (ents["storefront.advancedCustomization"].enabled) return;
  const structure = (c: ThemeConfig) => JSON.stringify({ order: c.sections.map((s) => `${s.type}:${s.id}`), header: c.header.variant, card: c.productCard.variant, page: c.productPage.layout, fonts: c.fonts, footer: c.footer.variant, radius: c.radius });
  if (structure(before) !== structure(after)) {
    throw Errors.entitlement("Rearranging sections, layouts and typography requires a plan with advanced customization. You can still edit text, images, colours and the announcement bar.");
  }
}

export async function saveDraft(ctx: VendorCtx, themeId: string, raw: unknown) {
  const tenantId = ctx.tenant.id;
  const theme = await db.storeTheme.findFirst({ where: { id: themeId, tenantId } });
  if (!theme) throw Errors.notFound("Theme");
  const config = themeConfigSchema.parse(raw);
  const base = themeConfigSchema.safeParse(theme.publishedConfig ?? theme.draftConfig);
  await enforceCustomizationEntitlement(tenantId, base.success ? base.data : getTemplate(theme.templateKey).config, config);
  await db.storeTheme.update({ where: { id: themeId }, data: { draftConfig: config as unknown as Prisma.InputJsonValue } });
  return config;
}

export async function publishDraft(ctx: VendorCtx, themeId: string) {
  const tenantId = ctx.tenant.id;
  const theme = await db.storeTheme.findFirst({ where: { id: themeId, tenantId } });
  if (!theme) throw Errors.notFound("Theme");
  const config = themeConfigSchema.parse(theme.draftConfig);
  await db.$transaction(async (tx) => {
    await tx.storeTheme.update({ where: { id: themeId }, data: { publishedConfig: config as unknown as Prisma.InputJsonValue, publishedAt: new Date() } });
    const last = await tx.storeThemeVersion.findFirst({ where: { themeId }, orderBy: { version: "desc" } });
    await tx.storeThemeVersion.create({ data: { themeId, tenantId, version: (last?.version ?? 0) + 1, config: config as unknown as Prisma.InputJsonValue, publishedBy: ctx.user.id } });
    await tx.store.update({ where: { tenantId }, data: { activeThemeId: themeId } });
  });
  await audit({ actor: actorOf(ctx), action: "theme.published", entityType: "StoreTheme", entityId: themeId });
}

export async function discardDraft(ctx: VendorCtx, themeId: string) {
  const theme = await db.storeTheme.findFirst({ where: { id: themeId, tenantId: ctx.tenant.id } });
  if (!theme) throw Errors.notFound("Theme");
  await db.storeTheme.update({ where: { id: themeId }, data: { draftConfig: (theme.publishedConfig ?? theme.draftConfig) as Prisma.InputJsonValue } });
}

export async function restoreVersion(ctx: VendorCtx, versionId: string) {
  const v = await db.storeThemeVersion.findFirst({ where: { id: versionId, tenantId: ctx.tenant.id } });
  if (!v) throw Errors.notFound("Version");
  await db.storeTheme.update({ where: { id: v.themeId }, data: { draftConfig: v.config as Prisma.InputJsonValue } });
  await audit({ actor: actorOf(ctx), action: "theme.version_restored", entityType: "StoreThemeVersion", entityId: v.id, summary: `Restored v${v.version} to draft` });
}
