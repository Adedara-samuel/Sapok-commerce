"use server";

import { redirect } from "next/navigation";
import type { TicketStatus } from "@prisma/client";
import { runAction } from "@/server/http";
import { platformLogin, platformLogout, requirePlatformUser } from "@/server/auth/platform";
import { requestPlatformPasswordReset, resetPassword } from "@/server/auth/accounts";
import { changeVendorStatus, createVendor, resetVendorAccess, updateVendor, type CreateVendorInput, type VendorStatusAction } from "@/server/platform/vendors";
import { checkSubdomainAvailability, renameSubdomain } from "@/server/tenancy/domains";
import { savePlan, setPlanActive, planInput } from "@/server/billing/plans";
import { adminAdjustLicense } from "@/server/billing/subscriptions";
import { savePlatformSettings, type PlatformSettings } from "@/server/platform/settings";
import { replyTicket, setTicketStatus } from "@/server/support/service";
import { updateDemoRequest } from "@/server/marketing/demo-requests";
import { grantManualDemoPass, manualPassInput, reissueDemoLink, revokeDemoPass } from "@/server/marketing/demo-pass";
import { signUpload } from "@/server/media/cloudinary";
import { enforceRateLimit, LIMITS } from "@/server/rate-limit";
import type { z } from "zod";

async function actor(roles?: Parameters<typeof requirePlatformUser>[0]) {
  const u = await requirePlatformUser(roles);
  return { type: "platform_user" as const, id: u.id, name: u.name };
}

/* Auth */

export async function adminLoginAction(input: { email: string; password: string }) {
  return runAction(() => platformLogin(input.email, input.password));
}

export async function adminLogoutAction() {
  await platformLogout();
  redirect("/admin/login");
}

export async function adminRequestResetAction(email: string) {
  return runAction(() => requestPlatformPasswordReset(email));
}

export async function adminResetPasswordAction(input: { token: string; password: string }) {
  return runAction(() => resetPassword("PLATFORM", input));
}

/* Vendors */

export async function checkSubdomainAction(label: string, city?: string) {
  return runAction(async () => {
    const a = await actor();
    await enforceRateLimit(`subcheck:${a.id}`, LIMITS.subdomainCheck.limit, LIMITS.subdomainCheck.window);
    return checkSubdomainAvailability(label, { city });
  });
}

export async function createVendorAction(input: CreateVendorInput) {
  return runAction(async () => {
    const res = await createVendor(input, await actor(["SUPER_ADMIN", "PLATFORM_ADMIN"]));
    return { id: res.tenant.id, invitationUrl: res.invitationUrl, emailDelivered: res.emailDelivered };
  }, "Vendor created");
}

export async function updateVendorAction(tenantId: string, input: Parameters<typeof updateVendor>[1]) {
  return runAction(async () => {
    await updateVendor(tenantId, input, await actor(["SUPER_ADMIN", "PLATFORM_ADMIN"]));
  }, "Vendor details saved");
}

export async function changeVendorStatusAction(tenantId: string, action: VendorStatusAction, reason: string | null) {
  return runAction(async () => {
    await changeVendorStatus(tenantId, action, reason, await actor(["SUPER_ADMIN", "PLATFORM_ADMIN"]));
  }, `Vendor ${action === "approve" ? "approved" : action === "suspend" ? "suspended" : action === "reactivate" ? "reactivated" : "deactivated"}`);
}

export async function resetVendorAccessAction(tenantId: string) {
  return runAction(async () => {
    const r = await resetVendorAccess(tenantId, await actor(["SUPER_ADMIN", "PLATFORM_ADMIN", "SUPPORT"]));
    return r;
  });
}

export async function renameSubdomainAction(tenantId: string, label: string) {
  return runAction(async () => {
    await renameSubdomain(tenantId, label, await actor(["SUPER_ADMIN", "PLATFORM_ADMIN"]));
  }, "Subdomain updated. The old address now redirects to the new one.");
}

/* Plans & licenses */

export async function savePlanAction(id: string | null, input: z.input<typeof planInput>) {
  return runAction(async () => {
    const plan = await savePlan(id, input, await actor(["SUPER_ADMIN", "FINANCE"]));
    return { id: plan.id };
  }, "Plan saved");
}

export async function setPlanActiveAction(id: string, isActive: boolean) {
  return runAction(async () => setPlanActive(id, isActive, await actor(["SUPER_ADMIN", "FINANCE"])), isActive ? "Plan activated" : "Plan hidden from new sign-ups");
}

export async function adjustLicenseAction(tenantId: string, input: Parameters<typeof adminAdjustLicense>[1]) {
  return runAction(async () => adminAdjustLicense(tenantId, input, await actor(["SUPER_ADMIN", "FINANCE"])), "License updated");
}

/* Settings */

export async function saveSettingsAction(input: Partial<PlatformSettings>) {
  return runAction(async () => {
    const a = await actor(["SUPER_ADMIN"]);
    await savePlatformSettings(input, a.id);
  }, "Settings saved");
}

/* Demo requests (leads from the marketing site) */

export async function updateDemoRequestAction(id: string, input: { status?: "NEW" | "CONTACTED" | "SCHEDULED" | "CONVERTED" | "CLOSED"; notes?: string }) {
  return runAction(async () => updateDemoRequest(id, input, await actor(["SUPER_ADMIN", "PLATFORM_ADMIN", "SUPPORT"])), "Demo request updated");
}

/* Demo access paid outside Paystack (bank transfer etc.): checked against an uploaded receipt */

const DEMO_GRANTERS = ["SUPER_ADMIN", "PLATFORM_ADMIN", "FINANCE"] as const;

export async function signReceiptUploadAction() {
  return runAction(async () => {
    await actor([...DEMO_GRANTERS]);
    return signUpload({ area: "proof" });
  });
}

export async function grantDemoPassAction(input: z.input<typeof manualPassInput>) {
  return runAction(async () => {
    const a = await actor([...DEMO_GRANTERS]);
    return grantManualDemoPass(input, { type: "platform_user", id: a.id, name: a.name });
  }, "Demo access granted");
}

export async function reissueDemoLinkAction(id: string) {
  return runAction(async () => {
    const a = await actor([...DEMO_GRANTERS]);
    return reissueDemoLink(id, { type: "platform_user", id: a.id, name: a.name });
  }, "New link created. The old one no longer works.");
}

export async function revokeDemoPassAction(id: string) {
  return runAction(async () => {
    const a = await actor([...DEMO_GRANTERS]);
    await revokeDemoPass(id, { type: "platform_user", id: a.id, name: a.name });
  }, "Demo access ended");
}

/* Support */

export async function replyTicketAction(ticketId: string, body: string) {
  return runAction(async () => {
    const a = await actor(["SUPER_ADMIN", "PLATFORM_ADMIN", "SUPPORT"]);
    await replyTicket(ticketId, { type: "platform_user", id: a.id, name: `${a.name} (SAPOK)` }, { body });
  }, "Reply sent");
}

export async function setTicketStatusAction(ticketId: string, status: TicketStatus) {
  return runAction(async () => setTicketStatus(ticketId, status, await actor(["SUPER_ADMIN", "PLATFORM_ADMIN", "SUPPORT"])), "Ticket updated");
}
