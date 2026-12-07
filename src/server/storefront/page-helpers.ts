import "server-only";
import { notFound, redirect } from "next/navigation";
import { loadStore } from "./context";
import { sfHref } from "@/components/storefront/theme-vars";

/** For storefront pages: the open store, or 404. */
export async function openStore(site: string) {
  const load = await loadStore(site);
  if (load.kind !== "ok") notFound();
  const { ctx, tenantId } = load;
  return { ctx, tenantId, href: (p: string) => sfHref(ctx.basePath, p, ctx.isDraft) };
}

/** For account pages: the signed-in shopper of THIS store, or a redirect to sign-in. */
export async function storeCustomer(site: string, nextPath: string) {
  const s = await openStore(site);
  if (!s.ctx.customer) redirect(s.href(`/account/login?next=${encodeURIComponent(nextPath)}`));
  return { ...s, customer: s.ctx.customer };
}
