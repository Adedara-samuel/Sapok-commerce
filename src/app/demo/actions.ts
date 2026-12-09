"use server";

import { redirect } from "next/navigation";
import { runAction } from "@/server/http";
import { Errors } from "@/server/errors";
import { currentDemoPass, startDemoPurchase } from "@/server/marketing/demo-pass";
import { demoAction, getDemoState, logActivity, resetDemoState, startDemoSession } from "@/server/demo/state";
import { DEMO_IDENTITIES, DEMO_PASSWORD, type DemoRole } from "@/server/demo/fixtures";

async function gated() {
  const pass = await currentDemoPass();
  if (!pass.active) throw Errors.forbidden("Unlock the live demo first");
}

/** Buy (or, when free, claim) demo access. Redirects to Paystack's checkout on success. */
export async function unlockDemoAction(input: { name: string; email: string }) {
  const res = await runAction(() => startDemoPurchase(input));
  if (res.ok) redirect(res.data.authorizationUrl);
  return res;
}

/** Sign in as one of the three demo identities (credentials are public demo values). */
export async function demoSignInAction(role: DemoRole, credentials?: { email: string; password: string }) {
  const res = await demoAction(async () => {
    await gated();
    // The SAPOK admin console is never part of the public demo.
    if (role !== "vendor" && role !== "customer") throw Errors.forbidden("This role isn't available in the demo");
    if (credentials) {
      const id = DEMO_IDENTITIES[role];
      if (credentials.email.trim().toLowerCase() !== id.email || credentials.password !== DEMO_PASSWORD) throw Errors.unauthenticated(`Use ${id.email} with password ${DEMO_PASSWORD}`);
    }
    const s = await startDemoSession();
    s.role = role;
    if (role === "customer") s.shopperSignedIn = true;
    logActivity(s, DEMO_IDENTITIES[role].name, "auth.login", `Signed in as ${DEMO_IDENTITIES[role].title}`);
  });
  if (res.ok) redirect(role === "vendor" ? "/demo/vendor" : "/demo/store");
  return res;
}

export async function demoSignOutAction() {
  await demoAction(async () => {
    const s = await getDemoState();
    if (s) {
      s.role = null;
      s.shopperSignedIn = false;
    }
  });
  redirect("/demo");
}

export async function demoResetAction() {
  return demoAction(async () => {
    await gated();
    const s = await getDemoState();
    if (!s) throw Errors.notFound("Demo session");
    await resetDemoState(s);
  }, "Demo data reset to the original sample store");
}
