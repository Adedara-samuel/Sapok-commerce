import "server-only";
import { redirect } from "next/navigation";
import { env } from "@/server/env";
import { currentDemoPass } from "@/server/marketing/demo-pass";
import { getDemoState } from "@/server/demo/state";
import type { DemoRole } from "@/server/demo/fixtures";

/**
 * Gate for every demo page: the demo must be enabled, the visitor must hold a
 * valid pass (unless SAPOK made the demo free) and have a live demo session.
 */
export async function requireDemo(nextPath: string, role?: DemoRole) {
  if (env().DEMO_ENABLED !== "true") redirect("/");
  const pass = await currentDemoPass();
  if (!pass.active) redirect("/demo");
  const state = await getDemoState();
  if (!state) redirect(`/demo/start?next=${encodeURIComponent(nextPath)}`);
  if (role && state.role !== role && !(role === "customer")) redirect("/demo");
  return state;
}
