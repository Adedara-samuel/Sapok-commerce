import "server-only";
import { z } from "zod";
import { db } from "../db";
import { Errors } from "../errors";
import { audit, type Actor } from "../audit";
import { MAX_MINOR } from "@/lib/money";

export const zoneInput = z
  .object({
    name: z.string().trim().min(2).max(80),
    states: z.array(z.string().trim().min(1).max(40)).min(1, "Choose at least one state"),
    cities: z.array(z.string().trim().min(1).max(60)).max(100).default([]),
    feeMinor: z.number().int().min(0).max(MAX_MINOR),
    freeOverMinor: z.number().int().min(0).max(MAX_MINOR).nullable().optional(),
    etaMinDays: z.number().int().min(0).max(60).default(1),
    etaMaxDays: z.number().int().min(0).max(90).default(3),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).max(1000).default(0),
  })
  .refine((z) => z.etaMaxDays >= z.etaMinDays, { path: ["etaMaxDays"], message: "Must be at least the minimum" });

export const methodInput = z.object({
  name: z.string().trim().min(2).max(80),
  type: z.enum(["DELIVERY", "PICKUP"]),
  description: z.string().trim().max(200).optional().or(z.literal("")),
  surchargeMinor: z.number().int().min(0).max(MAX_MINOR).default(0),
  pickupAddress: z.string().trim().max(300).optional().or(z.literal("")),
  instructions: z.string().trim().max(500).optional().or(z.literal("")),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

export const riderInput = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(20),
  vehicle: z.string().trim().max(60).optional().or(z.literal("")),
  isActive: z.boolean().default(true),
});

export async function saveZone(tenantId: string, id: string | null, raw: z.input<typeof zoneInput>, actor: Actor) {
  const z = zoneInput.parse(raw);
  const data = { ...z, freeOverMinor: z.freeOverMinor ?? null };
  if (id) {
    const r = await db.deliveryZone.updateMany({ where: { id, tenantId }, data });
    if (!r.count) throw Errors.notFound("Zone");
  } else await db.deliveryZone.create({ data: { ...data, tenantId } });
  await audit({ actor, tenantId, action: id ? "delivery.zone_updated" : "delivery.zone_created", entityType: "DeliveryZone", entityId: id, summary: z.name });
}

export async function deleteZone(tenantId: string, id: string, actor: Actor) {
  const r = await db.deliveryZone.deleteMany({ where: { id, tenantId } });
  if (!r.count) throw Errors.notFound("Zone");
  await audit({ actor, tenantId, action: "delivery.zone_deleted", entityType: "DeliveryZone", entityId: id });
}

export async function saveMethod(tenantId: string, id: string | null, raw: z.input<typeof methodInput>, actor: Actor) {
  const m = methodInput.parse(raw);
  const data = { ...m, description: m.description || null, pickupAddress: m.pickupAddress || null, instructions: m.instructions || null };
  if (id) {
    const r = await db.deliveryMethod.updateMany({ where: { id, tenantId }, data });
    if (!r.count) throw Errors.notFound("Delivery method");
  } else await db.deliveryMethod.create({ data: { ...data, tenantId } });
  await audit({ actor, tenantId, action: id ? "delivery.method_updated" : "delivery.method_created", entityType: "DeliveryMethod", entityId: id, summary: m.name });
}

export async function deleteMethod(tenantId: string, id: string, actor: Actor) {
  const r = await db.deliveryMethod.deleteMany({ where: { id, tenantId } });
  if (!r.count) throw Errors.notFound("Delivery method");
  await audit({ actor, tenantId, action: "delivery.method_deleted", entityType: "DeliveryMethod", entityId: id });
}

export async function saveRider(tenantId: string, id: string | null, raw: z.input<typeof riderInput>, actor: Actor) {
  const r = riderInput.parse(raw);
  const data = { ...r, vehicle: r.vehicle || null };
  if (id) {
    const res = await db.deliveryRider.updateMany({ where: { id, tenantId }, data });
    if (!res.count) throw Errors.notFound("Rider");
  } else await db.deliveryRider.create({ data: { ...data, tenantId } });
  await audit({ actor, tenantId, action: id ? "delivery.rider_updated" : "delivery.rider_created", entityType: "DeliveryRider", entityId: id, summary: r.name });
}

export async function deliverySetup(tenantId: string) {
  const [zones, methods, riders] = await Promise.all([
    db.deliveryZone.findMany({ where: { tenantId }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.deliveryMethod.findMany({ where: { tenantId }, orderBy: { sortOrder: "asc" } }),
    db.deliveryRider.findMany({ where: { tenantId }, orderBy: { name: "asc" } }),
  ]);
  return { zones, methods, riders };
}
