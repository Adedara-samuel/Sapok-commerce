/**
 * Slug and store-subdomain rules (shared by client previews and server validation).
 * The server is the authority: it re-validates and checks database uniqueness.
 */

/** Built-in reserved labels. Super Admin can add more (ReservedSubdomain table). */
export const RESERVED_SUBDOMAINS = new Set([
  "www", "app", "api", "admin", "administrator", "commerce", "demo", "dashboard", "vendor", "vendors",
  "store", "stores", "shop", "shops", "mail", "email", "smtp", "imap", "pop", "ftp", "sftp", "ssh",
  "cdn", "static", "assets", "media", "img", "images", "files", "status", "help", "support", "docs",
  "blog", "dev", "staging", "stage", "test", "testing", "qa", "beta", "alpha", "preview", "sandbox",
  "auth", "login", "logout", "signin", "signup", "register", "account", "accounts", "billing", "pay",
  "payment", "payments", "checkout", "invoice", "invoices", "secure", "security", "root", "system",
  "sapok", "sapoktech", "sapok-tech", "sapok-commerce", "sapok-pay", "sapok-ai", "official", "ns1",
  "ns2", "dns", "mx", "webmail", "portal", "console", "internal", "localhost", "null", "undefined",
  // Subdomains already used by other SAPOK TECH sites (an explicit DNS record wins over the store wildcard).
  "oja", "ivf",
]);

export const SUBDOMAIN_MIN = 3;
export const SUBDOMAIN_MAX = 48;

/** "Dara Fashion House & Co." -> "dara-fashion-house-co" */
export function slugify(input: string, max = 80) {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}

export function subdomainFromBusinessName(name: string) {
  return slugify(name.replace(/&/g, " "), SUBDOMAIN_MAX);
}

export type SubdomainValidation = { ok: true } | { ok: false; reason: string };

export function validateSubdomainFormat(label: string): SubdomainValidation {
  if (label.length < SUBDOMAIN_MIN) return { ok: false, reason: `Must be at least ${SUBDOMAIN_MIN} characters` };
  if (label.length > SUBDOMAIN_MAX) return { ok: false, reason: `Must be at most ${SUBDOMAIN_MAX} characters` };
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label))
    return { ok: false, reason: "Use lowercase letters, numbers and single hyphens; no leading or trailing hyphen" };
  if (label.includes("--")) return { ok: false, reason: "Consecutive hyphens are not allowed" };
  if (/^\d+$/.test(label)) return { ok: false, reason: "Cannot be only numbers" };
  if (RESERVED_SUBDOMAINS.has(label)) return { ok: false, reason: "This name is reserved by the platform" };
  return { ok: true };
}

/** Suggest alternatives when a label is taken. */
export function subdomainSuggestions(base: string, extra: { city?: string | null } = {}) {
  const b = base.slice(0, SUBDOMAIN_MAX - 6);
  const out = new Set<string>();
  if (extra.city) out.add(`${b}-${slugify(extra.city, 12)}`);
  out.add(`${b}-store`);
  out.add(`${b}-shop`);
  out.add(`${b}-ng`);
  out.add(`shop-${b}`);
  for (let i = 2; i <= 4; i++) out.add(`${b}-${i}`);
  return [...out].filter((s) => validateSubdomainFormat(s).ok).slice(0, 6);
}
