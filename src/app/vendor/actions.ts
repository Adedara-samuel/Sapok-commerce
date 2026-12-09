"use server";

import { redirect } from "next/navigation";
import type { BillingInterval, ProductStatus } from "@prisma/client";
import type { z } from "zod";
import { runAction } from "@/server/http";
import { Errors } from "@/server/errors";
import { requireVendor, requireVendorWrite, vendorActor, vendorLogin, vendorLogout, type VendorCtx } from "@/server/auth/vendor";
import { acceptVendorInvitation, requestVendorPasswordReset, resetPassword } from "@/server/auth/accounts";
import type { VendorPermission } from "@/lib/permissions";
import {
  adjustPrices,
  createProduct,
  deleteProducts,
  importProducts,
  setProductsFeatured,
  setProductsStatus,
  updateProduct,
  type ProductInput,
} from "@/server/catalog/products";
import { brandInput, categoryInput, collectionInput, deleteBrand, deleteCategory, deleteCollection, saveBrand, saveCategory, saveCollection } from "@/server/catalog/taxonomy";
import { adjustStock } from "@/server/inventory/service";
import { refundOrder, transitionOrder, type transitionInput, type refundInput } from "@/server/orders/service";
import { setCustomerBlocked, setCustomerNote } from "@/server/customers/service";
import { deleteMethod, deleteZone, saveMethod, saveRider, saveZone, type methodInput, type riderInput, type zoneInput } from "@/server/delivery/service";
import { deleteCoupon, saveCoupon, type couponInput } from "@/server/discounts/service";
import { inviteStaff, removeStaff, saveRole, updateStaff, type inviteInput, type roleInput } from "@/server/staff/service";
import { savePaymentConfig, savePolicies, saveStoreSettings, setStoreOnline, setWhatsappUpdates, type paymentConfigInput, type policiesInput, type storeSettingsInput } from "@/server/store/settings";
import { applyTemplate, discardDraft, publishDraft, restoreVersion, saveDraft } from "@/server/store/themes";
import { startSubscriptionCheckout } from "@/server/billing/subscriptions";
import { signUpload } from "@/server/media/cloudinary";
import { openTicket, replyTicket, setTicketStatus } from "@/server/support/service";
import { replyToReview, setReviewStatus } from "@/server/storefront/reviews";

type Write = { allowWhenLapsed?: boolean };

/** Resolve the signed-in vendor with write access for `permission`, then run `fn`. */
function write<T>(permission: VendorPermission, fn: (ctx: VendorCtx) => Promise<T>, msg?: string, opts: Write = {}) {
  return runAction(async () => fn(await requireVendorWrite(permission, opts)), msg);
}

/* ── Auth ─────────────────────────────────────────────────────────────── */

export async function vendorLoginAction(input: { email: string; password: string }) {
  return runAction(() => vendorLogin(input.email, input.password));
}

export async function vendorLogoutAction() {
  await vendorLogout();
  redirect("/vendor/login");
}

export async function vendorRequestResetAction(email: string) {
  return runAction(() => requestVendorPasswordReset(email));
}

export async function vendorResetPasswordAction(input: { token: string; password: string }) {
  return runAction(() => resetPassword("VENDOR", input));
}

export async function acceptInvitationAction(input: { token: string; password: string; name?: string }) {
  return runAction(() => acceptVendorInvitation(input));
}

/* ── Products ─────────────────────────────────────────────────────────── */

export async function saveProductAction(id: string | null, input: ProductInput) {
  return write(
    "products.manage",
    async (ctx) => {
      const actor = vendorActor(ctx);
      const p = id ? await updateProduct(ctx.tenant.id, id, input, actor) : await createProduct(ctx.tenant.id, input, actor);
      return { id: p!.id };
    },
    "Product saved",
  );
}

export async function bulkProductsAction(ids: string[], op: { kind: "status"; status: ProductStatus } | { kind: "featured"; value: boolean } | { kind: "price"; bps: number } | { kind: "delete" }) {
  return write("products.manage", async (ctx) => {
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 500) throw Errors.validation("Select between 1 and 500 products");
    const actor = vendorActor(ctx);
    const t = ctx.tenant.id;
    if (op.kind === "status") return setProductsStatus(t, ids, op.status, actor);
    if (op.kind === "featured") return setProductsFeatured(t, ids, op.value, actor);
    if (op.kind === "price") return adjustPrices(t, ids, Math.round(op.bps), actor);
    return deleteProducts(t, ids, actor);
  }, "Products updated");
}

export async function importProductsAction(rows: Record<string, string>[]) {
  return write("products.manage", (ctx) => importProducts(ctx.tenant.id, rows, vendorActor(ctx)));
}

export async function signUploadAction(area: "products" | "store" | "proof") {
  return runAction(async () => {
    const ctx = await requireVendorWrite(area === "products" ? "products.manage" : area === "proof" ? "orders.manage" : "store.manage");
    return signUpload({ tenantId: ctx.tenant.id, area });
  });
}

/* ── Taxonomy ─────────────────────────────────────────────────────────── */

export async function saveCategoryAction(id: string | null, input: z.input<typeof categoryInput>) {
  return write("products.manage", (ctx) => saveCategory(ctx.tenant.id, id, input, vendorActor(ctx)).then(() => undefined), "Category saved");
}
export async function deleteCategoryAction(id: string) {
  return write("products.manage", (ctx) => deleteCategory(ctx.tenant.id, id, vendorActor(ctx)).then(() => undefined), "Category deleted");
}
export async function saveBrandAction(id: string | null, input: z.input<typeof brandInput>) {
  return write("products.manage", (ctx) => saveBrand(ctx.tenant.id, id, input, vendorActor(ctx)).then(() => undefined), "Brand saved");
}
export async function deleteBrandAction(id: string) {
  return write("products.manage", (ctx) => deleteBrand(ctx.tenant.id, id, vendorActor(ctx)).then(() => undefined), "Brand deleted");
}
export async function saveCollectionAction(id: string | null, input: z.input<typeof collectionInput>) {
  return write("products.manage", (ctx) => saveCollection(ctx.tenant.id, id, input, vendorActor(ctx)).then(() => undefined), "Collection saved");
}
export async function deleteCollectionAction(id: string) {
  return write("products.manage", (ctx) => deleteCollection(ctx.tenant.id, id, vendorActor(ctx)).then(() => undefined), "Collection deleted");
}

/* ── Inventory ────────────────────────────────────────────────────────── */

export async function adjustStockAction(input: { variantId: string; mode: "set" | "delta"; quantity: number; type?: "ADJUSTMENT" | "RESTOCK" | "DAMAGE"; reason: string }) {
  return write("inventory.manage", (ctx) => adjustStock(ctx.tenant.id, input, vendorActor(ctx)).then(() => undefined), "Stock updated");
}

/* ── Orders ───────────────────────────────────────────────────────────── */

export async function transitionOrderAction(input: z.input<typeof transitionInput>) {
  return write("orders.manage", (ctx) => transitionOrder(ctx, input), "Order updated");
}

export async function refundOrderAction(input: z.input<typeof refundInput>) {
  return write("orders.refund", (ctx) => refundOrder(ctx, input), "Refund recorded");
}

/* ── Customers ────────────────────────────────────────────────────────── */

export async function setCustomerBlockedAction(customerId: string, blocked: boolean) {
  return write("customers.view", (ctx) => setCustomerBlocked(ctx.tenant.id, customerId, blocked, vendorActor(ctx)), blocked ? "Customer blocked from checkout" : "Customer unblocked");
}

export async function setCustomerNoteAction(customerId: string, note: string) {
  return write("customers.view", (ctx) => setCustomerNote(ctx.tenant.id, customerId, note, vendorActor(ctx)), "Note saved");
}

/* ── Reviews ──────────────────────────────────────────────────────────── */

export async function setReviewStatusAction(reviewId: string, status: "PUBLISHED" | "HIDDEN") {
  return write("products.manage", (ctx) => setReviewStatus(ctx.tenant.id, reviewId, status === "HIDDEN" ? "HIDDEN" : "PUBLISHED", vendorActor(ctx)), status === "HIDDEN" ? "Review hidden from your store" : "Review is visible again");
}

export async function replyToReviewAction(reviewId: string, reply: string) {
  return write("products.manage", (ctx) => replyToReview(ctx.tenant.id, reviewId, reply, vendorActor(ctx)), reply.trim() ? "Reply posted" : "Reply removed");
}

/* ── Delivery ─────────────────────────────────────────────────────────── */

export async function saveZoneAction(id: string | null, input: z.input<typeof zoneInput>) {
  return write("delivery.manage", (ctx) => saveZone(ctx.tenant.id, id, input, vendorActor(ctx)), "Delivery zone saved");
}
export async function deleteZoneAction(id: string) {
  return write("delivery.manage", (ctx) => deleteZone(ctx.tenant.id, id, vendorActor(ctx)), "Delivery zone deleted");
}
export async function saveMethodAction(id: string | null, input: z.input<typeof methodInput>) {
  return write("delivery.manage", (ctx) => saveMethod(ctx.tenant.id, id, input, vendorActor(ctx)), "Delivery method saved");
}
export async function deleteMethodAction(id: string) {
  return write("delivery.manage", (ctx) => deleteMethod(ctx.tenant.id, id, vendorActor(ctx)), "Delivery method deleted");
}
export async function saveRiderAction(id: string | null, input: z.input<typeof riderInput>) {
  return write("delivery.manage", (ctx) => saveRider(ctx.tenant.id, id, input, vendorActor(ctx)), "Rider saved");
}

/* ── Discounts ────────────────────────────────────────────────────────── */

export async function saveCouponAction(id: string | null, input: z.input<typeof couponInput>) {
  return write("discounts.manage", (ctx) => saveCoupon(ctx.tenant.id, id, input, vendorActor(ctx)), "Discount saved");
}
export async function deleteCouponAction(id: string) {
  return write("discounts.manage", (ctx) => deleteCoupon(ctx.tenant.id, id, vendorActor(ctx)), "Discount deleted");
}

/* ── Staff ────────────────────────────────────────────────────────────── */

export async function inviteStaffAction(input: z.input<typeof inviteInput>) {
  return write("staff.manage", (ctx) => inviteStaff(ctx, input));
}
export async function updateStaffAction(userId: string, input: { roleId?: string; status?: "ACTIVE" | "DISABLED" }) {
  return write("staff.manage", (ctx) => updateStaff(ctx, userId, input), "Team member updated");
}
export async function removeStaffAction(userId: string) {
  return write("staff.manage", (ctx) => removeStaff(ctx, userId), "Team member removed");
}
export async function saveRoleAction(id: string | null, input: z.input<typeof roleInput>) {
  return write("staff.manage", (ctx) => saveRole(ctx, id, input), "Role saved");
}

/* ── Store ────────────────────────────────────────────────────────────── */

export async function saveStoreSettingsAction(input: z.input<typeof storeSettingsInput>) {
  return write("store.manage", (ctx) => saveStoreSettings(ctx, input), "Store settings saved");
}
export async function savePoliciesAction(input: z.input<typeof policiesInput>) {
  return write("store.manage", (ctx) => savePolicies(ctx, input), "Policies saved");
}
export async function setStoreOnlineAction(isOnline: boolean, message?: string) {
  return write("store.manage", (ctx) => setStoreOnline(ctx, isOnline, message), isOnline ? "Your store is online" : "Your store is offline");
}
export async function savePaymentConfigAction(input: z.input<typeof paymentConfigInput>) {
  return write("payments.manage", (ctx) => savePaymentConfig(ctx, input), "Paystack connected");
}

/* ── Themes ───────────────────────────────────────────────────────────── */

export async function applyTemplateAction(templateKey: string, keepCustomizations = false) {
  return write("theme.manage", (ctx) => applyTemplate(ctx, templateKey, { keepCustomizations }).then(() => undefined), "Template applied to your live store");
}
export async function saveDraftAction(themeId: string, config: unknown) {
  return write("theme.manage", (ctx) => saveDraft(ctx, themeId, config).then(() => undefined));
}
export async function publishDraftAction(themeId: string) {
  return write("theme.manage", (ctx) => publishDraft(ctx, themeId), "Published to your live store");
}
export async function discardDraftAction(themeId: string) {
  return write("theme.manage", (ctx) => discardDraft(ctx, themeId), "Draft discarded");
}
export async function restoreVersionAction(versionId: string) {
  return write("theme.manage", (ctx) => restoreVersion(ctx, versionId), "Version restored to your draft. Publish to make it live.");
}

/* ── Billing (allowed even when the license has lapsed) ──────────────── */

export async function startCheckoutAction(planId: string, interval: BillingInterval) {
  const res = await write("billing.manage", (ctx) => startSubscriptionCheckout(ctx.tenant.id, planId, interval, vendorActor(ctx)), undefined, { allowWhenLapsed: true });
  if (res.ok) redirect(res.data.authorizationUrl);
  return res;
}

/* ── Support (allowed even when the license has lapsed) ──────────────── */

export async function openTicketAction(input: { subject: string; body: string }) {
  return runAction(async () => {
    const ctx = await requireVendor();
    const t = await openTicket(ctx.tenant.id, { id: ctx.user.id, name: ctx.user.name }, input);
    return { id: t.id };
  }, "Request sent to SAPOK support");
}

export async function replyTicketAction(ticketId: string, body: string) {
  return runAction(async () => {
    const ctx = await requireVendor();
    await replyTicket(ticketId, { type: "vendor_user", id: ctx.user.id, name: ctx.user.name, tenantId: ctx.tenant.id }, { body });
  }, "Reply sent");
}

export async function closeTicketAction(ticketId: string) {
  return runAction(async () => {
    const ctx = await requireVendor();
    await setTicketStatus(ticketId, "CLOSED", vendorActor(ctx), ctx.tenant.id);
  }, "Ticket closed");
}

export async function setWhatsappUpdatesAction(enabled: boolean) {
  return write("store.manage", (ctx) => setWhatsappUpdates(ctx, enabled), enabled ? "WhatsApp order updates are on" : "WhatsApp order updates are off");
}
