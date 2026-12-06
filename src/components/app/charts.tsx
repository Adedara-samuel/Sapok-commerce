"use client";

import * as React from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, Table2 } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export type SeriesFormat = { kind: "money"; currency: string } | { kind: "count"; unit?: string };

function fmtValue(v: number, f: SeriesFormat, compact = false) {
  if (f.kind === "money") return formatMoney(v, f.currency, { compact });
  const n = compact ? new Intl.NumberFormat("en-NG", { notation: "compact", maximumFractionDigits: 1 }).format(v) : v.toLocaleString();
  return f.unit ? `${n} ${f.unit}` : n;
}

function fmtDay(iso: string, long = false) {
  const d = new Date(`${iso}T00:00:00`);
  return new Intl.DateTimeFormat("en-NG", long ? { weekday: "short", day: "numeric", month: "short", year: "numeric" } : { day: "numeric", month: "short" }).format(d);
}

/** Single-series daily trend with crosshair tooltip and a table view (accessibility). */
export function TrendChart({
  title,
  description,
  data,
  format,
  height = 240,
  emptyText = "No activity in this period yet.",
}: {
  title: string;
  description?: string;
  data: { date: string; value: number }[];
  format: SeriesFormat;
  height?: number;
  emptyText?: string;
}) {
  const [view, setView] = React.useState<"chart" | "table">("chart");
  const id = React.useId().replace(/:/g, "");
  const total = data.reduce((s, d) => s + d.value, 0);
  const empty = data.length === 0 || data.every((d) => d.value === 0);

  return (
    <div className="rounded-xl border border-line bg-surface shadow-sm">
      <div className="flex items-start justify-between gap-3 px-5 pt-4">
        <div>
          <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
          {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
        </div>
        <div className="flex rounded-md border border-line p-0.5" role="group" aria-label="Display as">
          {(["chart", "table"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={cn("grid size-7 place-items-center rounded text-muted transition-colors", view === v ? "bg-surface-2 text-ink" : "hover:text-ink")}
              aria-label={v === "chart" ? "Chart view" : "Table view"}
            >
              {v === "chart" ? <BarChart3 className="size-3.5" /> : <Table2 className="size-3.5" />}
            </button>
          ))}
        </div>
      </div>
      {empty ? (
        <div className="grid place-items-center px-5 text-sm text-muted" style={{ height }}>
          {emptyText}
        </div>
      ) : view === "chart" ? (
        <div className="px-2 pb-3 pt-4" style={{ height: height + 28 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id={`fill-${id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--viz-series)" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="var(--viz-series)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
              <XAxis
                dataKey="date"
                tickFormatter={(v: string) => fmtDay(v)}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                axisLine={{ stroke: "var(--viz-axis)" }}
                tickLine={false}
                minTickGap={28}
              />
              <YAxis
                tickFormatter={(v: number) => fmtValue(v, format, true)}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={64}
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ stroke: "var(--viz-axis)", strokeWidth: 1 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const p = payload[0].payload as { date: string; value: number };
                  return (
                    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-md">
                      <div className="text-muted">{fmtDay(p.date, true)}</div>
                      <div className="tabular mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
                        <span className="size-2 rounded-full bg-[var(--viz-series)]" aria-hidden />
                        {fmtValue(p.value, format)}
                      </div>
                    </div>
                  );
                }}
              />
              <Area type="monotone" dataKey="value" name={title} stroke="var(--viz-series)" strokeWidth={2} fill={`url(#fill-${id})`} activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)" }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-3 max-h-[280px] overflow-y-auto border-t border-line scrollbar-thin">
          <table className="w-full text-sm">
            <caption className="sr-only">{title}</caption>
            <thead className="sticky top-0 bg-surface-2">
              <tr>
                <th className="px-5 py-2 text-left text-xs font-medium text-muted">Date</th>
                <th className="px-5 py-2 text-right text-xs font-medium text-muted">Value</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.date} className="border-t border-line">
                  <td className="px-5 py-1.5 text-ink-2">{fmtDay(d.date, true)}</td>
                  <td className="tabular px-5 py-1.5 text-right text-ink">{fmtValue(d.value, format)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-line-strong">
                <td className="px-5 py-2 font-medium text-ink">Total</td>
                <td className="tabular px-5 py-2 text-right font-semibold text-ink">{fmtValue(total, format)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

/**
 * Ranked horizontal bars rendered as plain HTML: one hue, every value labelled,
 * so it reads without colour and doubles as its own table.
 */
export function BarList({ items, format, emptyText = "Nothing to show yet." }: { items: { label: string; value: number; hint?: string }[]; format: SeriesFormat; emptyText?: string }) {
  if (!items.length) return <p className="py-8 text-center text-sm text-muted">{emptyText}</p>;
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((it) => (
        <li key={it.label} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate text-ink">
              {it.label}
              {it.hint && <span className="ml-1.5 text-muted">{it.hint}</span>}
            </span>
            <span className="tabular shrink-0 font-medium text-ink">{fmtValue(it.value, format)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-2" aria-hidden>
            <div className="h-full rounded-full bg-[var(--viz-series)]" style={{ width: `${Math.max(2, (it.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
