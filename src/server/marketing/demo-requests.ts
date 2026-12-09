import "server-only";
import { z } from "zod";
import type { DemoRequestStatus, Prisma } from "@prisma/client";
import { db } from "../db";
import { env } from "../env";
import { Errors } from "../errors";
import { audit, type Actor } from "../audit";
import { requestMeta } from "../auth/session";
import { enforceRateLimit } from "../rate-limit";
import { notify } from "../notifications/service";
import { getPlatformSettings } from "../platform/settings";
import { formatDate } from "@/lib/utils";

export const demoRequestInput = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(200),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  businessName: z.string().trim().min(2, "Enter your business name").max(160),
  category: z.string().trim().max(60).optional().or(z.literal("")),
  monthlyOrders: z.string().trim().max(40).optional().or(z.literal("")),
  preferredDate: z.coerce.date().nullable().optional(),
  preferredTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
  message: z.string().trim().max(2000).optional().or(z.literal("")),
  /** honeypot: real visitors never fill this */
  website: z.string().max(0).optional().or(z.literal("")),
});

export async function submitDemoRequest(raw: z.input<typeof demoRequestInput>) {
  const meta = await requestMeta();
  await enforceRateLimit(`demo-request:${meta.ip}`, 5, 60 * 60);
  const input = demoRequestInput.parse(raw);
  if (input.website) return; // bot: accept silently, store nothing
  if (input.preferredDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (input.preferredDate < today) throw Errors.validation("Choose a date from today onwards", { fields: { preferredDate: "Date is in the past" } });
  }
  const req = await db.demoRequest.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone || null,
      businessName: input.businessName,
      category: input.category || null,
      monthlyOrders: input.monthlyOrders || null,
      preferredDate: input.preferredDate ?? null,
      preferredTime: input.preferredTime ?? null,
      message: input.message || null,
      ipAddress: meta.ip,
    },
  });
  const preferred = req.preferredDate ? `${formatDate(req.preferredDate)}${req.preferredTime ? ` at ${req.preferredTime}` : ""}` : "Not specified";
  const settings = await getPlatformSettings();
  const inbox = env().NOTIFY_EMAIL || settings.supportEmail;
  if (inbox) {
    await notify({
      template: "demo_request",
      to: inbox,
      vars: { name: req.name, email: req.email, phone: req.phone ?? "no phone", businessName: req.businessName, category: req.category ?? "unspecified", preferred, monthlyOrders: req.monthlyOrders ?? "unspecified", message: req.message ?? "" },
      cta: { label: "Open demo requests", url: `${env().APP_URL}/admin/demo-requests` },
    });
  }
  await notify({
    template: "demo_request_received",
    to: req.email,
    vars: { name: req.name, preferredLine: req.preferredDate ? ` for ${preferred}` : "" },
  });
}

export async function listDemoRequests(q: { status?: string; page?: number; pageSize?: number }) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = Math.min(100, q.pageSize ?? 25);
  const where: Prisma.DemoRequestWhereInput = q.status && q.status !== "all" ? { status: q.status as DemoRequestStatus } : {};
  const [rows, total, counts] = await Promise.all([
    db.demoRequest.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    db.demoRequest.count({ where }),
    db.demoRequest.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return { rows, total, page, pageSize, counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Record<string, number> };
}

export async function updateDemoRequest(id: string, input: { status?: DemoRequestStatus; notes?: string }, actor: Actor) {
  const r = await db.demoRequest.updateMany({ where: { id }, data: { ...(input.status ? { status: input.status } : {}), ...(input.notes !== undefined ? { notes: input.notes.slice(0, 2000) } : {}) } });
  if (!r.count) throw Errors.notFound("Demo request");
  await audit({ actor, action: "lead.updated", entityType: "DemoRequest", entityId: id, summary: input.status });
}

export async function newDemoRequestCount() {
  return db.demoRequest.count({ where: { status: "NEW" } });
}
