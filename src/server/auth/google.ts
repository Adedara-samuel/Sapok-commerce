import "server-only";
import { createHash, createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "../db";
import { env, integrations, storeUrl } from "../env";
import { Errors } from "../errors";
import { randomToken, safeEqual } from "../crypto";
import { hashPassword } from "../password";
import { audit } from "../audit";
import { requestMeta } from "./session";
import { enforceRateLimit } from "../rate-limit";
import { createSession } from "./session";
import { consumeToken, issueToken } from "./tokens";
import { resolveStoreHost } from "../tenancy/domains";
import { tenantForSite } from "../storefront/context";
import { attachCartToCustomer } from "../storefront/cart";
import { getTenantEntitlements } from "../entitlements/service";

/**
 * "Continue with Google" for SHOPPERS on vendor storefronts.
 *
 * Google needs exact redirect URIs, so every store shares one callback on the
 * app host (APP_URL/api/auth/google/callback). After verifying Google's ID
 * token we hand the shopper back to the store they came from with a one-time,
 * two-minute token; the store host exchanges it for its own session cookie.
 * Authorization-code flow with PKCE and a signed, short-lived state cookie.
 */
const STATE_COOKIE = "sc_goauth";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo";

/** "Sign in with Google" is a plan feature (Business and up), on top of the platform having Google configured. */
export async function googleSignInEnabled(tenantId: string) {
  if (!integrations().google) return false;
  return (await getTenantEntitlements(tenantId))["auth.google"].enabled;
}

export const googleCallbackUrl = () => `${env().APP_URL}/api/auth/google/callback`;

function sign(payload: string) {
  return createHmac("sha256", env().ENCRYPTION_KEY).update(payload).digest("base64url");
}
const b64 = (s: string) => Buffer.from(s).toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString();

type Flow = { state: string; verifier: string; site: string; next: string; returnBase: string; exp: number };

/** The storefront bases a shopper may legitimately return to for this store. */
export async function allowedReturnBases(site: string) {
  const resolved = site.includes(".") ? await resolveStoreHost({ hostname: site }) : await resolveStoreHost({ label: site });
  if (!resolved) return [];
  const domains = await db.tenantDomain.findMany({ where: { tenantId: resolved.tenantId, status: "ACTIVE" }, select: { hostname: true } });
  return [`${env().APP_URL}/store/${resolved.slug}`, ...domains.map((d) => storeUrl(d.hostname))];
}

export async function googleAuthUrl(input: { site: string; next: string; from: string }) {
  if (!integrations().google) throw Errors.integration("Google sign-in isn't configured");
  const meta = await requestMeta();
  await enforceRateLimit(`google:start:${meta.ip}`, 30, 600);
  const site = z.string().min(1).max(253).parse(input.site).toLowerCase();
  const bases = await allowedReturnBases(site);
  if (!bases.length) throw Errors.notFound("Store");
  const store = await tenantForSite(site);
  if (!store) throw Errors.notFound("Store");
  if (!(await googleSignInEnabled(store.tenant.id))) throw Errors.forbidden("Google sign-in isn't available at this store.");
  const returnBase = bases.includes(input.from) ? input.from : bases[0];
  const next = /^\/[a-zA-Z0-9\-_/]*$/.test(input.next) && !input.next.startsWith("//") ? input.next : "/account";

  const verifier = randomToken(48);
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const flow: Flow = { state: randomToken(24), verifier, site, next, returnBase, exp: Date.now() + 10 * 60_000 };
  const body = b64(JSON.stringify(flow));
  (await cookies()).set(STATE_COOKIE, `${body}.${sign(body)}`, { httpOnly: true, sameSite: "lax", secure: env().NODE_ENV === "production", path: "/api/auth/google", maxAge: 600 });

  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    client_id: env().GOOGLE_CLIENT_ID,
    redirect_uri: googleCallbackUrl(),
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return url.toString();
}

async function readFlow(): Promise<Flow | null> {
  const raw = (await cookies()).get(STATE_COOKIE)?.value;
  (await cookies()).delete({ name: STATE_COOKIE, path: "/api/auth/google" });
  if (!raw) return null;
  const [body, sig] = raw.split(".");
  if (!body || !sig || !safeEqual(sign(body), sig)) return null;
  try {
    const f = JSON.parse(unb64(body)) as Flow;
    return f.exp > Date.now() ? f : null;
  } catch {
    return null;
  }
}

const tokenInfo = z.object({
  aud: z.string(),
  iss: z.string(),
  sub: z.string().min(1).max(255),
  email: z.string().email(),
  email_verified: z.union([z.literal("true"), z.literal(true)]),
  name: z.string().optional(),
  exp: z.coerce.number(),
});

/** Handles Google's redirect. Returns the URL to send the browser to (always a storefront page). */
export async function completeGoogleCallback(params: { code: string | null; state: string | null; error: string | null }, fetchImpl: typeof fetch = fetch) {
  const flow = await readFlow();
  if (!flow) return { url: `${env().APP_URL}/`, error: "Your sign-in session expired. Please try again." };
  const back = (error: string) => ({ url: `${flow.returnBase}/account/login?next=${encodeURIComponent(flow.next)}&error=${encodeURIComponent(error)}`, error });
  if (params.error) return back(params.error === "access_denied" ? "Google sign-in was cancelled." : "Google sign-in failed. Please try again.");
  if (!params.code || !params.state || !safeEqual(params.state, flow.state)) return back("Google sign-in failed. Please try again.");

  // Exchange the code (server-to-server, with the PKCE verifier).
  const res = await fetchImpl(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: params.code, client_id: env().GOOGLE_CLIENT_ID, client_secret: env().GOOGLE_CLIENT_SECRET, redirect_uri: googleCallbackUrl(), grant_type: "authorization_code", code_verifier: flow.verifier }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  const tok = res?.ok ? ((await res.json()) as { id_token?: string }) : null;
  if (!tok?.id_token) return back("We couldn't verify your Google account. Please try again.");

  // Verify the ID token with Google (signature, expiry) and check audience/issuer ourselves.
  const infoRes = await fetchImpl(`${TOKENINFO_URL}?id_token=${encodeURIComponent(tok.id_token)}`, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
  const parsed = infoRes?.ok ? tokenInfo.safeParse(await infoRes.json()) : null;
  const info = parsed?.success ? parsed.data : null;
  if (!info || info.aud !== env().GOOGLE_CLIENT_ID || !["accounts.google.com", "https://accounts.google.com"].includes(info.iss) || info.exp * 1000 < Date.now()) {
    return back("We couldn't verify your Google account. Please try again.");
  }

  const store = await tenantForSite(flow.site);
  if (!store) return back("This store isn't available right now.");
  const tenantId = store.tenant.id;
  // Re-checked here: the plan may have changed while the shopper was at Google.
  if (!(await googleSignInEnabled(tenantId))) return back("Google sign-in isn't available at this store. Please sign in with your email.");
  const email = info.email.toLowerCase();

  // Find by Google subject, else by verified email (links the Google account), else create.
  let customer = (await db.customer.findUnique({ where: { googleSub: info.sub } })) ?? (await db.customer.findUnique({ where: { email } }));
  if (customer && !customer.googleSub) customer = await db.customer.update({ where: { id: customer.id }, data: { googleSub: info.sub, emailVerifiedAt: customer.emailVerifiedAt ?? new Date() } });
  if (!customer) {
    customer = await db.customer.create({
      data: { email, name: (info.name ?? email.split("@")[0]).slice(0, 120), googleSub: info.sub, emailVerifiedAt: new Date(), passwordHash: await hashPassword(randomToken(32)) },
    });
  }
  const membership = await db.customerStoreMembership.upsert({ where: { tenantId_customerId: { tenantId, customerId: customer.id } }, create: { tenantId, customerId: customer.id }, update: {} });
  if (membership.isBlocked) return back("Your account can't shop at this store. Please contact the store.");

  const { token } = await issueToken({ purpose: "GOOGLE_HANDOFF", realm: "CUSTOMER", subjectId: customer.id, tenantId });
  await audit({ actor: { type: "customer", id: customer.id, name: customer.name }, tenantId, action: "auth.google", entityType: "Customer", entityId: customer.id });
  return { url: `${flow.returnBase}/account/google?token=${encodeURIComponent(token)}&next=${encodeURIComponent(flow.next)}`, error: null };
}

/** On the store's own host: swap the one-time hand-off token for a store session. */
export async function completeGoogleHandoff(site: string, token: string) {
  const store = await tenantForSite(site);
  if (!store) throw Errors.notFound("Store");
  const row = await db.$transaction((tx) => consumeToken(tx, token, "GOOGLE_HANDOFF"));
  if (row.realm !== "CUSTOMER" || row.tenantId !== store.tenant.id) throw Errors.validation("This sign-in link isn't valid for this store.");
  await createSession("CUSTOMER", row.subjectId, store.tenant.id);
  await attachCartToCustomer(store.tenant.id, row.subjectId);
}
