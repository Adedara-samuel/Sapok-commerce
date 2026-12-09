import "server-only";
import { z } from "zod";
import { platformHosts } from "@/lib/hosts";
import { kvConfigured } from "./kv";

/**
 * Validated server environment. Secrets live only here (never NEXT_PUBLIC_*).
 * Optional integrations are reported via `integrations()` so the UI can show
 * honest "not configured" states instead of pretending they work.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().optional(),
  REDIS_URL: z.string().optional().default(""),
  ROOT_DOMAIN: z.string().default("localhost:3000"),
  APP_HOSTS: z.string().default("localhost:3000"),
  DEMO_HOST: z.string().default(""),
  APP_URL: z.string().default("http://localhost:3000"),
  STORE_PROTOCOL: z.enum(["http", "https"]).default("http"),
  ENCRYPTION_KEY: z.string().optional().default(""),
  PAYSTACK_SECRET_KEY: z.string().optional().default(""),
  PAYSTACK_PUBLIC_KEY: z.string().optional().default(""),
  PAYSTACK_BASE_URL: z.string().default("https://api.paystack.co"),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),
  CLOUDINARY_UPLOAD_FOLDER: z.string().default("sapok-commerce"),
  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASSWORD: z.string().optional().default(""),
  SMTP_SECURE: z.string().default("false"),
  EMAIL_FROM: z.string().default("Oja by SAPOK <no-reply@sapoktech.xyz>"),
  /** Inbox for internal alerts (e.g. demo requests). Falls back to the platform support email. */
  NOTIFY_EMAIL: z.string().optional().default(""),
  /** "meta" = WhatsApp Cloud API (graph.facebook.com). Empty = WhatsApp messages off. */
  WHATSAPP_PROVIDER: z.string().optional().default(""),
  /** Permanent System User access token (Meta Business settings) */
  WHATSAPP_API_TOKEN: z.string().optional().default(""),
  /** Phone number ID of the sending number (WhatsApp > API setup) */
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(""),
  WHATSAPP_API_VERSION: z.string().default("v21.0"),
  /** Language code the message templates were approved in */
  WHATSAPP_TEMPLATE_LANG: z.string().default("en"),
  /** App secret: verifies that webhook calls really come from Meta */
  WHATSAPP_APP_SECRET: z.string().optional().default(""),
  /** Any random string; typed into Meta when subscribing the webhook */
  WHATSAPP_VERIFY_TOKEN: z.string().optional().default(""),
  /** WhatsApp order updates are "coming soon" until this is "1": no messages, no checkout opt-in. */
  WHATSAPP_UPDATES_LIVE: z.string().optional().default(""),
  JOBS_SECRET: z.string().optional().default(""),
  /** Vercel Cron sends this as a Bearer token to /api/jobs/run */
  CRON_SECRET: z.string().optional().default(""),
  /** Google OAuth client for shopper sign-in on storefronts */
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
  DEMO_ENABLED: z.string().default("true"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

export function env(): Env {
  if (!cached) cached = schema.parse(process.env);
  return cached;
}

export function appHosts(): string[] {
  return [...env().APP_HOSTS.split(","), ...platformHosts()].map((h) => h.trim().toLowerCase()).filter(Boolean);
}

export function integrations() {
  const e = env();
  return {
    paystackPlatform: Boolean(e.PAYSTACK_SECRET_KEY),
    cloudinary: Boolean(e.CLOUDINARY_CLOUD_NAME && e.CLOUDINARY_API_KEY && e.CLOUDINARY_API_SECRET),
    email: Boolean(e.SMTP_HOST),
    /** Launch switch: false = WhatsApp updates shown as "coming soon" everywhere. */
    whatsappLive: e.WHATSAPP_UPDATES_LIVE === "1",
    whatsapp: e.WHATSAPP_UPDATES_LIVE === "1" && e.WHATSAPP_PROVIDER === "meta" && Boolean(e.WHATSAPP_API_TOKEN && e.WHATSAPP_PHONE_NUMBER_ID),
    redis: kvConfigured(),
    jobs: Boolean(e.CRON_SECRET || e.JOBS_SECRET),
    encryption: Boolean(e.ENCRYPTION_KEY),
    google: Boolean(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET && e.ENCRYPTION_KEY),
  };
}

/** Public URL of a store hostname. */
export function storeUrl(hostname: string, path = "") {
  return `${env().STORE_PROTOCOL}://${hostname}${path}`;
}

export function subdomainHost(label: string) {
  return `${label}.${env().ROOT_DOMAIN}`.toLowerCase();
}
