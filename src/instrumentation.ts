import type { Instrumentation } from "next";

/**
 * Server error reporting. Every uncaught server error (pages, route handlers,
 * Server Actions, proxy) is written as one structured JSON line, which Vercel's
 * logs index for search and alerts. Optionally forwarded to ERROR_WEBHOOK_URL
 * (e.g. a Slack/Discord/Better Stack incoming webhook) for instant alerts.
 *
 * Deliberately excluded: request headers and bodies, which can carry cookies,
 * session tokens and personal data.
 */
export function register() {}

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const e = err as Error & { digest?: string };
  const entry = {
    level: "error",
    event: "server.unhandled_error",
    at: new Date().toISOString(),
    message: e?.message ?? String(err),
    digest: e?.digest,
    name: e?.name,
    stack: e?.stack?.split("\n").slice(0, 8).join("\n"),
    method: request.method,
    path: request.path.split("?")[0], // query strings can carry tokens (reset links, tracking codes)
    route: context.routePath,
    routeType: context.routeType,
    deployment: process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7),
  };
  console.error(JSON.stringify(entry));

  const hook = process.env.ERROR_WEBHOOK_URL;
  if (hook && process.env.NODE_ENV === "production") {
    try {
      await fetch(hook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: `🚨 ${entry.routeType} error on ${entry.route}: ${entry.message}${entry.digest ? ` (digest ${entry.digest})` : ""}` }),
        signal: AbortSignal.timeout(3000),
      });
    } catch {
      // Alerting must never break the request.
    }
  }
};
