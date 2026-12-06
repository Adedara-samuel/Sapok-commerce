/**
 * Money helpers. All amounts are integer minor units (kobo for NGN).
 * Floating point never touches stored amounts.
 */

export const MAX_MINOR = 2_000_000_000; // fits a Postgres INT with headroom

const CURRENCY_LOCALE: Record<string, string> = {
  NGN: "en-NG",
  USD: "en-US",
  GHS: "en-GH",
  KES: "en-KE",
  ZAR: "en-ZA",
  GBP: "en-GB",
  EUR: "en-IE",
};

export function formatMoney(minor: number, currency = "NGN", opts: { compact?: boolean } = {}) {
  const major = minor / 100;
  const fmt = new Intl.NumberFormat(CURRENCY_LOCALE[currency] ?? "en-NG", {
    style: "currency",
    currency,
    notation: opts.compact ? "compact" : "standard",
    minimumFractionDigits: opts.compact ? 0 : major % 1 === 0 ? 0 : 2,
    maximumFractionDigits: opts.compact ? 1 : 2,
  });
  return fmt.format(major);
}

/** Parse a user-entered major amount ("12,500.50") into minor units. Returns null if invalid. */
export function toMinor(input: string | number): number | null {
  const s = typeof input === "number" ? String(input) : input.replace(/[,\s₦]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const minor = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(minor) || minor > MAX_MINOR) return null;
  return minor;
}

export function toMajorString(minor: number) {
  return (minor / 100).toFixed(2).replace(/\.00$/, "");
}

/** Percentage of an amount where pct is in basis points (1000 = 10%). Rounds half up. */
export function applyBps(minor: number, bps: number) {
  return Math.round((minor * bps) / 10_000);
}
