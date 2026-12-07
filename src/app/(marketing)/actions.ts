"use server";

import { runAction } from "@/server/http";
import { submitDemoRequest, type demoRequestInput } from "@/server/marketing/demo-requests";
import type { z } from "zod";

export async function bookDemoAction(input: z.input<typeof demoRequestInput>) {
  return runAction(() => submitDemoRequest(input));
}
