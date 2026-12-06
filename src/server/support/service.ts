import "server-only";
import { z } from "zod";
import type { Prisma, TicketStatus } from "@prisma/client";
import { db } from "../db";
import { Errors } from "../errors";
import { audit, type Actor } from "../audit";
import { getTenantEntitlements } from "../entitlements/service";

export const ticketInput = z.object({
  subject: z.string().trim().min(4, "Add a short subject").max(140),
  body: z.string().trim().min(10, "Describe the issue in a little more detail").max(5000),
});

export const replyInput = z.object({ body: z.string().trim().min(1, "Write a reply").max(5000) });

/** Vendor opens a ticket. Priority follows the plan's priority-support entitlement. */
export async function openTicket(tenantId: string, author: { id: string; name: string }, raw: z.input<typeof ticketInput>) {
  const input = ticketInput.parse(raw);
  const ent = await getTenantEntitlements(tenantId);
  const ticket = await db.supportTicket.create({
    data: {
      tenantId,
      subject: input.subject,
      priority: ent["support.priority"]?.enabled ? "high" : "normal",
      openedById: author.id,
      messages: { create: { authorType: "vendor_user", authorId: author.id, authorName: author.name, body: input.body } },
    },
  });
  await audit({ actor: { type: "vendor_user", id: author.id, tenantId, name: author.name }, tenantId, action: "support.opened", entityType: "SupportTicket", entityId: ticket.id, summary: input.subject });
  return ticket;
}

/** Reply from either side. Vendors may only reply on their own tenant's tickets. */
export async function replyTicket(ticketId: string, author: { type: "vendor_user" | "platform_user"; id: string; name: string; tenantId?: string }, raw: z.input<typeof replyInput>) {
  const input = replyInput.parse(raw);
  const ticket = await db.supportTicket.findUnique({ where: { id: ticketId } });
  if (!ticket || (author.type === "vendor_user" && ticket.tenantId !== author.tenantId)) throw Errors.notFound("Ticket");
  if (ticket.status === "CLOSED") throw Errors.conflict("This ticket is closed. Open a new one if you still need help.");
  await db.$transaction([
    db.supportMessage.create({ data: { ticketId, authorType: author.type, authorId: author.id, authorName: author.name, body: input.body } }),
    // A platform reply waits on the vendor; a vendor reply re-opens the ticket for SAPOK.
    db.supportTicket.update({ where: { id: ticketId }, data: { status: author.type === "platform_user" ? "PENDING" : "OPEN" } }),
  ]);
}

export async function setTicketStatus(ticketId: string, status: TicketStatus, actor: Actor, tenantId?: string) {
  const ticket = await db.supportTicket.findUnique({ where: { id: ticketId } });
  if (!ticket || (tenantId && ticket.tenantId !== tenantId)) throw Errors.notFound("Ticket");
  await db.supportTicket.update({ where: { id: ticketId }, data: { status } });
  await audit({ actor, tenantId: ticket.tenantId, action: "support.status", entityType: "SupportTicket", entityId: ticketId, summary: status });
}

export async function listTickets(q: { tenantId?: string; status?: string; page?: number; pageSize?: number }) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = Math.min(50, q.pageSize ?? 20);
  const where: Prisma.SupportTicketWhereInput = {
    ...(q.tenantId ? { tenantId: q.tenantId } : {}),
    ...(q.status && q.status !== "all" ? { status: q.status as TicketStatus } : {}),
  };
  const [rows, total] = await Promise.all([
    db.supportTicket.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { tenant: { select: { businessName: true, slug: true } }, _count: { select: { messages: true } } },
    }),
    db.supportTicket.count({ where }),
  ]);
  return { rows, total, page, pageSize };
}

export async function getTicket(ticketId: string, tenantId?: string) {
  const ticket = await db.supportTicket.findUnique({
    where: { id: ticketId },
    include: { tenant: { select: { id: true, businessName: true, slug: true } }, messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!ticket || (tenantId && ticket.tenantId !== tenantId)) return null;
  return ticket;
}
