/** Builds `${path}?…` from current search params with overrides; empty values are dropped. */
export function withParams(path: string, current: Record<string, string | string[] | undefined>, patch: Record<string, string | number | null | undefined> = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(current)) if (typeof v === "string" && v) qs.set(k, v);
  for (const [k, v] of Object.entries(patch)) {
    if (v == null || v === "") qs.delete(k);
    else qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `${path}?${s}` : path;
}

export function pageParam(v: string | undefined) {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n < 100_000 ? n : 1;
}
