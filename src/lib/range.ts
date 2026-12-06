/**
 * Parses ?from=YYYY-MM-DD&to=YYYY-MM-DD into an inclusive UTC day range.
 * Reports bucket by UTC day (matching date_trunc in Postgres), so ranges are UTC too.
 * Invalid or missing values fall back to the last `defaultDays` days; the span is capped.
 */
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86_400_000;

function parseYmd(s?: string | null) {
  if (!s || !YMD.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date : null;
}

export function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function parseRange(q: { from?: string | null; to?: string | null }, defaultDays = 30, maxDays = 366) {
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  let to = parseYmd(q.to) ?? today;
  if (to > today) to = today;
  let from = parseYmd(q.from) ?? new Date(to.getTime() - (defaultDays - 1) * DAY);
  if (from > to) from = to;
  const maxFrom = new Date(to.getTime() - (maxDays - 1) * DAY);
  if (from < maxFrom) from = maxFrom;
  const end = new Date(to.getTime() + DAY - 1);
  const days = Math.round((to.getTime() - from.getTime()) / DAY) + 1;
  return { from, to: end, fromYmd: ymd(from), toYmd: ymd(to), days };
}

/** Every UTC day key (YYYY-MM-DD) from `from` to `to` inclusive. */
export function dayKeys(from: Date, to: Date) {
  const keys: string[] = [];
  for (let t = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()); t <= to.getTime(); t += DAY) keys.push(ymd(new Date(t)));
  return keys;
}
