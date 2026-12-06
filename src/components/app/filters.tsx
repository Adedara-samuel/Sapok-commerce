"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { Input, Select } from "@/components/ui/form";
import { DateRangePicker, fromYmd, toYmd, type DateRange } from "@/components/ui/date-time";
import { cn } from "@/lib/utils";

/** Returns a setter that merges params into the URL (dropping empties) and resets pagination. */
function useSetParams() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, startTransition] = React.useTransition();
  return React.useCallback(
    (patch: Record<string, string | null | undefined>, opts: { keepPage?: boolean } = {}) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v == null || v === "" || v === "all") next.delete(k);
        else next.set(k, v);
      }
      if (!opts.keepPage) next.delete("page");
      const qs = next.toString();
      startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
    },
    [params, pathname, router],
  );
}

export function FilterBar({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:flex-wrap sm:items-center", className)}>{children}</div>;
}

export function SearchFilter({ param = "q", placeholder = "Search…", className }: { param?: string; placeholder?: string; className?: string }) {
  const params = useSearchParams();
  const setParams = useSetParams();
  const [value, setValue] = React.useState(params.get(param) ?? "");
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => setParams({ [param]: value.trim() || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <div className={cn("w-full sm:w-72", className)}>
      <Input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        leading={<Search />}
        trailing={
          value ? (
            <button type="button" onClick={() => setValue("")} className="grid size-6 place-items-center rounded text-muted hover:text-ink" aria-label="Clear search">
              <X className="size-3.5" />
            </button>
          ) : undefined
        }
      />
    </div>
  );
}

export function SelectFilter({ param, options, label, className }: { param: string; options: { value: string; label: string }[]; label: string; className?: string }) {
  const params = useSearchParams();
  const setParams = useSetParams();
  return (
    <div className={cn("w-full sm:w-auto sm:min-w-[160px]", className)}>
      <Select aria-label={label} value={params.get(param) ?? "all"} onChange={(e) => setParams({ [param]: e.target.value })}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** Date-range control bound to ?from=YYYY-MM-DD&to=YYYY-MM-DD. */
export function DateRangeFilter({ defaultFrom, defaultTo, className, align = "end" }: { defaultFrom?: string; defaultTo?: string; className?: string; align?: "start" | "end" }) {
  const params = useSearchParams();
  const setParams = useSetParams();
  const value: DateRange = { from: fromYmd(params.get("from") ?? defaultFrom), to: fromYmd(params.get("to") ?? defaultTo) };
  return (
    <DateRangePicker
      className={className}
      align={align}
      value={value}
      max={new Date()}
      onChange={(r) => setParams({ from: r.from ? toYmd(r.from) : null, to: r.to ? toYmd(r.to) : null })}
    />
  );
}

/** Server-side helper shape: parse ?from/?to with a default window, clamped to sane bounds. */
export type RangeParams = { from?: string; to?: string };
