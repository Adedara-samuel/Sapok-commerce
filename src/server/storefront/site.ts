import "server-only";
import { headers } from "next/headers";
import { env } from "../env";
import { Errors } from "../errors";
import { resolveStoreHost } from "../tenancy/domains";
import { tenantForSite } from "./context";

/**
 * Resolve the store for a storefront action. On a store host the `site`
 * argument must match the host's store (an action can never target another
 * store). Throws when the store isn't open for business.
 */
export async function storeForAction(siteRaw: string) {
  const site = decodeURIComponent(String(siteRaw ?? "")).toLowerCase().slice(0, 253);
  const h = await headers();
  const surface = h.get("x-sapok-surface");
  const hostSite = h.get("x-store-site");
  if (surface === "store" && hostSite && hostSite.toLowerCase() !== site) throw Errors.forbidden("Cross-store request blocked");
  const found = await tenantForSite(site);
  if (!found) throw Errors.notFound("Store");
  if (!found.store.isOnline) throw Errors.forbidden("This store is temporarily closed");
  return { ...found, site, onStoreHost: surface === "store" };
}

/** Absolute storefront URL for a path, matching how the shopper is browsing (own host or app-host preview path). */
export async function storefrontUrl(site: string, path: string) {
  const h = await headers();
  if (h.get("x-sapok-surface") === "store") {
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
    return `${env().STORE_PROTOCOL}://${host}${path}`;
  }
  const resolved = site.includes(".") ? await resolveStoreHost({ hostname: site }) : await resolveStoreHost({ label: site });
  return `${env().APP_URL}/store/${encodeURIComponent(resolved?.slug ?? site)}${path}`;
}
