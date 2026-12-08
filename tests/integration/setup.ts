/**
 * Runs in every integration worker before the test files load, so the app's
 * database client and env() see the test configuration only.
 */
import { testDatabaseUrl } from "./global-setup";

process.env.DATABASE_URL = testDatabaseUrl();
(process.env as Record<string, string>).NODE_ENV = "test";
// No real email, payment or messaging traffic from tests.
for (const k of ["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "PAYSTACK_SECRET_KEY", "PAYSTACK_PUBLIC_KEY", "WHATSAPP_API_TOKEN", "WHATSAPP_PROVIDER", "GOOGLE_CLIENT_SECRET"]) {
  process.env[k] = "";
}
