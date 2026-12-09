import "server-only";
import { db } from "../db";
import { Errors } from "../errors";
import { createSession, destroySession, readSession, requestMeta } from "./session";
import { hashPassword, LOCKOUT, verifyPassword } from "../password";
import { enforceRateLimit, LIMITS } from "../rate-limit";

/**
 * Shoppers have one global identity (Customer) and a CustomerStoreMembership
 * per store. A customer session is bound to the store (tenant) where it was
 * created: it is ignored on any other store, so store relationships stay isolated.
 */
export async function getCustomer(tenantId: string) {
  const session = await readSession("CUSTOMER");
  if (!session || session.tenantId !== tenantId) return null;
  const customer = await db.customer.findUnique({ where: { id: session.subjectId } });
  if (!customer) return null;
  const membership = await db.customerStoreMembership.findUnique({
    where: { tenantId_customerId: { tenantId, customerId: customer.id } },
  });
  if (!membership || membership.isBlocked) return null;
  return { id: customer.id, name: customer.name, email: customer.email, phone: customer.phone, emailVerified: Boolean(customer.emailVerifiedAt) };
}

export async function requireCustomer(tenantId: string) {
  const c = await getCustomer(tenantId);
  if (!c) throw Errors.unauthenticated("Please sign in to continue");
  return c;
}

async function ensureMembership(tenantId: string, customerId: string) {
  const m = await db.customerStoreMembership.upsert({
    where: { tenantId_customerId: { tenantId, customerId } },
    create: { tenantId, customerId },
    update: {},
  });
  if (m.isBlocked) throw Errors.forbidden("Your account cannot shop at this store. Please contact the store.");
}

export async function registerCustomer(
  tenantId: string,
  input: { name: string; email: string; phone?: string | null; password: string; marketingOptIn?: boolean },
) {
  const meta = await requestMeta();
  await enforceRateLimit(`register:customer:${meta.ip}`, LIMITS.register.limit, LIMITS.register.window);
  const email = input.email.toLowerCase().trim();
  const existing = await db.customer.findUnique({ where: { email } });
  if (existing) throw Errors.conflict("An account with this email already exists. Please sign in instead.");
  const customer = await db.customer.create({
    data: { email, name: input.name.trim(), phone: input.phone?.trim() || null, passwordHash: await hashPassword(input.password) },
  });
  await db.customerStoreMembership.create({ data: { tenantId, customerId: customer.id, marketingOptIn: Boolean(input.marketingOptIn) } });
  await createSession("CUSTOMER", customer.id, tenantId);
  return customer;
}

export async function loginCustomer(tenantId: string, emailRaw: string, password: string) {
  const meta = await requestMeta();
  await enforceRateLimit(`login:customer:${meta.ip}`, LIMITS.login.limit, LIMITS.login.window);
  const customer = await db.customer.findUnique({ where: { email: emailRaw.toLowerCase().trim() } });
  if (customer?.lockedUntil && customer.lockedUntil > new Date()) throw Errors.rateLimited("Account temporarily locked. Try again later.");
  const ok = await verifyPassword(customer?.passwordHash, password);
  if (!customer || !ok) {
    if (customer) {
      const failed = customer.failedLogins + 1;
      await db.customer.update({
        where: { id: customer.id },
        data: { failedLogins: failed, lockedUntil: failed >= LOCKOUT.maxFailures ? new Date(Date.now() + LOCKOUT.lockMinutes * 60_000) : null },
      });
    }
    throw Errors.unauthenticated("Invalid email or password");
  }
  await ensureMembership(tenantId, customer.id);
  await db.customer.update({ where: { id: customer.id }, data: { failedLogins: 0, lockedUntil: null } });
  await createSession("CUSTOMER", customer.id, tenantId);
  return customer;
}

export async function logoutCustomer() {
  await destroySession("CUSTOMER");
}
