import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { unstable_rethrow } from "next/navigation";
import { AppError, Errors, isAppError } from "./errors";

/** Consistent API envelope: { ok: true, data } | { ok: false, error: { code, message, fields? } } */
export type ApiFailure = { ok: false; error: { code: string; message: string; fields?: Record<string, string> } };
export type ApiSuccess<T> = { ok: true; data: T };
export type ApiResult<T> = ApiSuccess<T> | ApiFailure;

export function zodFields(e: ZodError) {
  const fields: Record<string, string> = {};
  for (const issue of e.issues) {
    const k = issue.path.join(".") || "_";
    if (!fields[k]) fields[k] = issue.message;
  }
  return fields;
}

export function toFailure(e: unknown): { status: number; body: ApiFailure } {
  if (e instanceof ZodError) {
    return { status: 422, body: { ok: false, error: { code: "VALIDATION_ERROR", message: "Please check the highlighted fields", fields: zodFields(e) } } };
  }
  if (isAppError(e)) {
    return {
      status: e.status,
      body: { ok: false, error: { code: e.code, message: e.message, fields: e.details?.fields as Record<string, string> | undefined } },
    };
  }
  console.error("[unhandled]", e);
  return { status: 500, body: { ok: false, error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." } } };
}

/**
 * Same-origin check for state-changing JSON requests (CSRF defence in depth on top of SameSite=Lax cookies).
 */
export function assertSameOrigin(req: NextRequest) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) throw Errors.forbidden("Cross-site request blocked");
  try {
    if (new URL(origin).host.toLowerCase() !== host.toLowerCase()) throw new Error();
  } catch {
    throw Errors.forbidden("Cross-site request blocked");
  }
}

type Handler<C> = (req: NextRequest, ctx: C) => Promise<unknown>;

/** Route-handler controller wrapper: origin check, error mapping, JSON envelope. */
export function apiRoute<C = unknown>(handler: Handler<C>, opts: { skipOriginCheck?: boolean } = {}) {
  return async (req: NextRequest, ctx: C) => {
    try {
      if (!opts.skipOriginCheck) assertSameOrigin(req);
      const data = await handler(req, ctx);
      if (data instanceof Response) return data;
      return NextResponse.json({ ok: true, data } satisfies ApiSuccess<unknown>);
    } catch (e) {
      const { status, body } = toFailure(e);
      return NextResponse.json(body, { status });
    }
  };
}

export async function parseJson<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw Errors.validation("Request body must be valid JSON");
  }
  return schema.parse(raw);
}

/** Server Action result. */
export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fields?: Record<string, string> };

/** Server Action controller wrapper: maps errors to a serialisable result (redirects pass through). */
export async function runAction<T>(fn: () => Promise<T>, successMessage?: string): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data, message: successMessage };
  } catch (e) {
    unstable_rethrow(e); // let redirect()/notFound() propagate
    const { body } = toFailure(e);
    return { ok: false, error: body.error.message, fields: body.error.fields };
  }
}

export { AppError };
