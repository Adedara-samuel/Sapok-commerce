"use client";

/**
 * SAPOK design-system date & time controls. These replace native browser
 * date/time inputs everywhere so they look identical across browsers, match
 * the light/dark theme, and are fully keyboard accessible.
 *
 *   <Calendar>         month grid (single or range selection)
 *   <DatePicker>       single date        → hidden input "yyyy-mm-dd"
 *   <DateRangePicker>  range with presets → hidden inputs "<name>From" / "<name>To"
 *   <TimePicker>       hour/minute (12h)  → hidden input "HH:mm" (24h)
 *   <DateTimePicker>   date + time        → hidden input ISO string
 */

import * as React from "react";
import { Popover } from "radix-ui";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/* ── Date helpers (local time, no library) ─────────────────────────────── */

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}
function addMonths(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}
function sameDay(a: Date | null | undefined, b: Date | null | undefined) {
  return !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
function sameMonth(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}
export function toYmd(d: Date | null | undefined) {
  if (!d) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function fromYmd(s: string | null | undefined): Date | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}
function fmtDate(d: Date | null, style: "short" | "long" = "short") {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-NG", style === "long" ? { weekday: "short", day: "numeric", month: "short", year: "numeric" } : { day: "numeric", month: "short", year: "numeric" }).format(d);
}
function monthGrid(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7; // Monday-first
  const start = addDays(first, -offset);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

const triggerBase =
  "flex h-9 w-full items-center gap-2 rounded-md border border-line-strong bg-surface px-3 text-left text-sm text-ink shadow-sm transition-colors hover:border-faint focus-visible:border-brand focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/15 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted aria-[invalid=true]:border-danger-strong data-[state=open]:border-brand data-[state=open]:ring-3 data-[state=open]:ring-brand/15";

function PopoverPanel({ children, className, align = "start" }: { children: React.ReactNode; className?: string; align?: "start" | "end" | "center" }) {
  return (
    <Popover.Portal>
      <Popover.Content
        align={align}
        sideOffset={6}
        collisionPadding={12}
        className={cn("z-50 rounded-xl border border-line bg-surface shadow-lg outline-none data-[state=open]:animate-fade-in", className)}
      >
        {children}
      </Popover.Content>
    </Popover.Portal>
  );
}

/* ── Calendar ──────────────────────────────────────────────────────────── */

type CalendarProps = {
  month: Date;
  onMonthChange: (m: Date) => void;
  selected?: Date | null;
  range?: { from: Date | null; to: Date | null };
  hoverDate?: Date | null;
  onHover?: (d: Date | null) => void;
  onSelect: (d: Date) => void;
  min?: Date | null;
  max?: Date | null;
  showNav?: { prev?: boolean; next?: boolean };
  autoFocus?: boolean;
};

export function Calendar({ month, onMonthChange, selected, range, hoverDate, onHover, onSelect, min, max, showNav = { prev: true, next: true }, autoFocus }: CalendarProps) {
  const today = startOfDay(new Date());
  const days = monthGrid(month);
  const [focused, setFocused] = React.useState<Date>(() => selected ?? range?.from ?? (sameMonth(today, month) ? today : month));
  const gridRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!sameMonth(focused, month)) setFocused(new Date(month.getFullYear(), month.getMonth(), Math.min(focused.getDate(), 28)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  React.useEffect(() => {
    if (!autoFocus) return;
    const el = gridRef.current?.querySelector<HTMLButtonElement>('button[data-focus="true"]');
    el?.focus();
  }, [autoFocus, focused]);

  const disabled = (d: Date) => (min && d < startOfDay(min)) || (max && d > startOfDay(max));

  const move = (d: Date) => {
    setFocused(d);
    if (!sameMonth(d, month)) onMonthChange(new Date(d.getFullYear(), d.getMonth(), 1));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const map: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in map) {
      e.preventDefault();
      move(addDays(focused, map[e.key]!));
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const n = e.key === "PageUp" ? -1 : 1;
      move(new Date(focused.getFullYear(), focused.getMonth() + n, Math.min(focused.getDate(), 28)));
    } else if (e.key === "Home") {
      e.preventDefault();
      move(addDays(focused, -((focused.getDay() + 6) % 7)));
    } else if (e.key === "End") {
      e.preventDefault();
      move(addDays(focused, 6 - ((focused.getDay() + 6) % 7)));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!disabled(focused)) onSelect(focused);
    }
  };

  const rangeEnd = range?.to ?? (range?.from && hoverDate ? hoverDate : null);
  const [lo, hi] = range?.from && rangeEnd ? (range.from <= rangeEnd ? [range.from, rangeEnd] : [rangeEnd, range.from]) : [null, null];

  return (
    <div className="w-[17.5rem] select-none p-3">
      <div className="mb-2 flex items-center justify-between">
        {showNav.prev ? (
          <button type="button" onClick={() => onMonthChange(addMonths(month, -1))} className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink" aria-label="Previous month">
            <ChevronLeft className="size-4" />
          </button>
        ) : (
          <span className="size-8" />
        )}
        <div className="text-sm font-semibold text-ink" aria-live="polite">
          {MONTHS[month.getMonth()]} {month.getFullYear()}
        </div>
        {showNav.next ? (
          <button type="button" onClick={() => onMonthChange(addMonths(month, 1))} className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink" aria-label="Next month">
            <ChevronRight className="size-4" />
          </button>
        ) : (
          <span className="size-8" />
        )}
      </div>
      <div className="grid grid-cols-7 text-center" role="row">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1.5 text-[11px] font-medium uppercase tracking-wide text-faint" role="columnheader">
            {w}
          </div>
        ))}
      </div>
      <div ref={gridRef} role="grid" aria-label={`${MONTHS[month.getMonth()]} ${month.getFullYear()}`} className="grid grid-cols-7 gap-y-0.5" onKeyDown={onKeyDown} onMouseLeave={() => onHover?.(null)}>
        {days.map((d) => {
          const outside = !sameMonth(d, month);
          const isDisabled = !!disabled(d);
          const isSelected = sameDay(d, selected) || sameDay(d, range?.from) || sameDay(d, range?.to);
          const inRange = lo && hi && d > lo && d < hi;
          const isStart = lo && sameDay(d, lo);
          const isEnd = hi && sameDay(d, hi);
          const isToday = sameDay(d, today);
          const isFocus = sameDay(d, focused);
          return (
            <div
              key={d.toISOString()}
              role="gridcell"
              className={cn(
                "relative flex h-9 items-center justify-center",
                inRange && "bg-brand-soft",
                isStart && hi && !sameDay(lo, hi) && "rounded-l-md bg-gradient-to-r from-transparent from-50% to-brand-soft to-50%",
                isEnd && lo && !sameDay(lo, hi) && "rounded-r-md bg-gradient-to-l from-transparent from-50% to-brand-soft to-50%",
              )}
            >
              <button
                type="button"
                tabIndex={isFocus ? 0 : -1}
                data-focus={isFocus}
                disabled={isDisabled}
                aria-selected={isSelected || undefined}
                aria-current={isToday ? "date" : undefined}
                aria-label={fmtDate(d, "long")}
                onClick={() => {
                  setFocused(d);
                  onSelect(d);
                }}
                onMouseEnter={() => onHover?.(d)}
                onFocus={() => setFocused(d)}
                className={cn(
                  "tabular relative grid size-9 place-items-center rounded-md text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand",
                  outside ? "text-faint" : "text-ink",
                  !isSelected && !isDisabled && "hover:bg-surface-2",
                  inRange && !isSelected && "text-ink hover:bg-brand/15",
                  isSelected && "bg-brand font-semibold text-brand-ink hover:bg-brand-hover",
                  isDisabled && "cursor-not-allowed text-faint/60 line-through decoration-faint/40",
                )}
              >
                {d.getDate()}
                {isToday && !isSelected && <span className="absolute bottom-1 size-1 rounded-full bg-brand" aria-hidden />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── DatePicker ────────────────────────────────────────────────────────── */

export function DatePicker({
  value,
  onChange,
  name,
  placeholder = "Select date",
  min,
  max,
  disabled,
  clearable = true,
  id,
  invalid,
  className,
}: {
  value: Date | null;
  onChange: (d: Date | null) => void;
  name?: string;
  placeholder?: string;
  min?: Date | null;
  max?: Date | null;
  disabled?: boolean;
  clearable?: boolean;
  id?: string;
  invalid?: boolean;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [month, setMonth] = React.useState(() => value ?? new Date());
  React.useEffect(() => {
    if (open) setMonth(value ?? new Date());
  }, [open, value]);

  const today = startOfDay(new Date());
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      {name && <input type="hidden" name={name} value={toYmd(value)} />}
      <div className={cn("relative", className)}>
        <Popover.Trigger asChild disabled={disabled}>
          <button type="button" id={id} aria-invalid={invalid || undefined} aria-haspopup="dialog" className={cn(triggerBase, clearable && value && "pr-9")}>
            <CalendarDays className="size-4 shrink-0 text-muted" aria-hidden />
            <span className={cn("truncate", !value && "text-faint")}>{value ? fmtDate(value) : placeholder}</span>
          </button>
        </Popover.Trigger>
        {clearable && value && !disabled && (
          <button type="button" onClick={() => onChange(null)} className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-muted hover:bg-surface-2 hover:text-ink" aria-label="Clear date">
            <X className="size-3.5" />
          </button>
        )}
      </div>
      <PopoverPanel>
        <Calendar
          month={month}
          onMonthChange={setMonth}
          selected={value}
          min={min}
          max={max}
          autoFocus
          onSelect={(d) => {
            onChange(d);
            setOpen(false);
          }}
        />
        <div className="flex items-center justify-between border-t border-line px-3 py-2">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={(min && today < startOfDay(min)) || (max && today > startOfDay(max)) || false}
            onClick={() => {
              onChange(today);
              setOpen(false);
            }}
          >
            Today
          </Button>
          {clearable && (
            <Button type="button" variant="ghost" size="xs" onClick={() => { onChange(null); setOpen(false); }}>
              Clear
            </Button>
          )}
        </div>
      </PopoverPanel>
    </Popover.Root>
  );
}

/* ── DateRangePicker ───────────────────────────────────────────────────── */

export type DateRange = { from: Date | null; to: Date | null };

export const RANGE_PRESETS: { key: string; label: string; range: () => DateRange }[] = [
  { key: "today", label: "Today", range: () => ({ from: startOfDay(new Date()), to: startOfDay(new Date()) }) },
  { key: "7d", label: "Last 7 days", range: () => ({ from: addDays(startOfDay(new Date()), -6), to: startOfDay(new Date()) }) },
  { key: "30d", label: "Last 30 days", range: () => ({ from: addDays(startOfDay(new Date()), -29), to: startOfDay(new Date()) }) },
  { key: "90d", label: "Last 90 days", range: () => ({ from: addDays(startOfDay(new Date()), -89), to: startOfDay(new Date()) }) },
  { key: "mtd", label: "This month", range: () => ({ from: new Date(new Date().getFullYear(), new Date().getMonth(), 1), to: startOfDay(new Date()) }) },
  {
    key: "lm",
    label: "Last month",
    range: () => {
      const n = new Date();
      return { from: new Date(n.getFullYear(), n.getMonth() - 1, 1), to: new Date(n.getFullYear(), n.getMonth(), 0) };
    },
  },
  { key: "ytd", label: "This year", range: () => ({ from: new Date(new Date().getFullYear(), 0, 1), to: startOfDay(new Date()) }) },
];

export function DateRangePicker({
  value,
  onChange,
  name,
  placeholder = "Select dates",
  min,
  max,
  disabled,
  presets = true,
  className,
  align = "start",
}: {
  value: DateRange;
  onChange: (r: DateRange) => void;
  name?: string;
  placeholder?: string;
  min?: Date | null;
  max?: Date | null;
  disabled?: boolean;
  presets?: boolean;
  className?: string;
  align?: "start" | "end";
}) {
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<DateRange>(value);
  const [hover, setHover] = React.useState<Date | null>(null);
  const [month, setMonth] = React.useState(() => addMonths(value.to ?? new Date(), -1));

  React.useEffect(() => {
    if (open) {
      setDraft(value);
      setMonth(addMonths(value.to ?? new Date(), -1));
    }
  }, [open, value]);

  const pick = (d: Date) => {
    if (!draft.from || (draft.from && draft.to)) setDraft({ from: d, to: null });
    else setDraft(d < draft.from ? { from: d, to: draft.from } : { from: draft.from, to: d });
  };

  const activePreset = RANGE_PRESETS.find((p) => {
    const r = p.range();
    return sameDay(r.from, value.from) && sameDay(r.to, value.to);
  });
  const label = activePreset ? activePreset.label : value.from ? `${fmtDate(value.from)}${value.to && !sameDay(value.from, value.to) ? ` – ${fmtDate(value.to)}` : ""}` : "";

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      {name && (
        <>
          <input type="hidden" name={`${name}From`} value={toYmd(value.from)} />
          <input type="hidden" name={`${name}To`} value={toYmd(value.to)} />
        </>
      )}
      <Popover.Trigger asChild disabled={disabled}>
        <button type="button" aria-haspopup="dialog" className={cn(triggerBase, "w-auto min-w-[220px]", className)}>
          <CalendarDays className="size-4 shrink-0 text-muted" aria-hidden />
          <span className={cn("truncate", !label && "text-faint")}>{label || placeholder}</span>
        </button>
      </Popover.Trigger>
      <PopoverPanel align={align} className="max-w-[calc(100vw-1.5rem)]">
        <div className="flex flex-col sm:flex-row">
          {presets && (
            <div className="flex gap-1 overflow-x-auto border-b border-line p-2 sm:w-40 sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-r">
              {RANGE_PRESETS.map((p) => {
                const r = p.range();
                const active = sameDay(r.from, draft.from) && sameDay(r.to, draft.to);
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => {
                      setDraft(r);
                      setMonth(addMonths(r.to ?? new Date(), -1));
                    }}
                    className={cn("whitespace-nowrap rounded-md px-2.5 py-1.5 text-left text-[13px] transition-colors", active ? "bg-brand-soft font-medium text-brand" : "text-ink-2 hover:bg-surface-2")}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          )}
          <div>
            <div className="flex">
              <Calendar month={month} onMonthChange={setMonth} range={draft} hoverDate={hover} onHover={setHover} onSelect={pick} min={min} max={max} showNav={{ prev: true, next: false }} autoFocus />
              <div className="hidden md:block">
                <Calendar month={addMonths(month, 1)} onMonthChange={(m) => setMonth(addMonths(m, -1))} range={draft} hoverDate={hover} onHover={setHover} onSelect={pick} min={min} max={max} showNav={{ prev: false, next: true }} />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-line px-3 py-2.5">
              <span className="tabular text-xs text-muted">
                {draft.from ? `${fmtDate(draft.from)} – ${draft.to ? fmtDate(draft.to) : "…"}` : "Choose a start date"}
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!draft.from}
                  onClick={() => {
                    onChange({ from: draft.from, to: draft.to ?? draft.from });
                    setOpen(false);
                  }}
                >
                  Apply
                </Button>
              </div>
            </div>
          </div>
        </div>
      </PopoverPanel>
    </Popover.Root>
  );
}

/* ── TimePicker ────────────────────────────────────────────────────────── */

function TimeColumn({ items, active, onPick, fmt, label }: { items: number[]; active: number | null; onPick: (v: number) => void; fmt?: (v: number) => string; label: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div ref={ref} role="listbox" aria-label={label} className="scrollbar-thin flex h-56 flex-col gap-0.5 overflow-y-auto p-1">
      {items.map((it) => (
        <button
          key={it}
          type="button"
          role="option"
          aria-selected={it === active}
          onClick={() => onPick(it)}
          className={cn("tabular shrink-0 rounded-md px-3 py-1.5 text-center text-[13px] transition-colors", it === active ? "bg-brand font-semibold text-brand-ink" : "text-ink hover:bg-surface-2")}
        >
          {fmt ? fmt(it) : it}
        </button>
      ))}
    </div>
  );
}

/** value is "HH:mm" in 24h; displayed in 12h with AM/PM. */
export function TimePicker({
  value,
  onChange,
  name,
  placeholder = "Select time",
  minuteStep = 5,
  disabled,
  id,
  invalid,
  className,
  "aria-label": ariaLabel,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  name?: string;
  placeholder?: string;
  minuteStep?: 1 | 5 | 10 | 15 | 30;
  disabled?: boolean;
  id?: string;
  invalid?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const parsed = value && /^\d{2}:\d{2}$/.test(value) ? { h: Number(value.slice(0, 2)), m: Number(value.slice(3)) } : null;
  const h12 = parsed ? ((parsed.h + 11) % 12) + 1 : null;
  const meridiem = parsed ? (parsed.h >= 12 ? "PM" : "AM") : null;
  const label = parsed ? `${h12}:${String(parsed.m).padStart(2, "0")} ${meridiem}` : "";

  const set = (next: { h12?: number; m?: number; mer?: "AM" | "PM" }) => {
    const hh = next.h12 ?? h12 ?? 9;
    const mm = next.m ?? parsed?.m ?? 0;
    const mer = next.mer ?? meridiem ?? (next.h12 ? "AM" : "AM");
    const h24 = (hh % 12) + (mer === "PM" ? 12 : 0);
    onChange(`${String(h24).padStart(2, "0")}:${String(mm).padStart(2, "0")}`);
  };

  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  const minutes = Array.from({ length: 60 / minuteStep }, (_, i) => i * minuteStep);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      {name && <input type="hidden" name={name} value={value ?? ""} />}
      <Popover.Trigger asChild disabled={disabled}>
        <button type="button" id={id} aria-label={ariaLabel ? `${ariaLabel}${label ? `: ${label}` : ""}` : undefined} aria-invalid={invalid || undefined} aria-haspopup="dialog" className={cn(triggerBase, className)}>
          <Clock className="size-4 shrink-0 text-muted" aria-hidden />
          <span className={cn("tabular truncate", !label && "text-faint")}>{label || placeholder}</span>
        </button>
      </Popover.Trigger>
      <PopoverPanel>
        <div className="flex divide-x divide-line">
          <TimeColumn label="Hour" items={hours} active={h12} onPick={(v) => set({ h12: v })} />
          <TimeColumn label="Minute" items={minutes} active={parsed ? parsed.m - (parsed.m % minuteStep) : null} onPick={(v) => set({ m: v })} fmt={(v) => String(v).padStart(2, "0")} />
          <div className="flex flex-col gap-0.5 p-1" role="listbox" aria-label="AM or PM">
            {(["AM", "PM"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="option"
                aria-selected={meridiem === m}
                onClick={() => set({ mer: m })}
                className={cn("rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors", meridiem === m ? "bg-brand text-brand-ink" : "text-ink hover:bg-surface-2")}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-line px-3 py-2">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => {
              const n = new Date();
              const m = Math.round(n.getMinutes() / minuteStep) * minuteStep;
              const d = new Date(n.getFullYear(), n.getMonth(), n.getDate(), n.getHours(), m);
              onChange(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);
            }}
          >
            Now
          </Button>
          <div className="flex gap-1">
            <Button type="button" variant="ghost" size="xs" onClick={() => onChange(null)}>
              Clear
            </Button>
            <Button type="button" size="xs" onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      </PopoverPanel>
    </Popover.Root>
  );
}

/* ── DateTimePicker ────────────────────────────────────────────────────── */

export function DateTimePicker({
  value,
  onChange,
  name,
  min,
  max,
  disabled,
  defaultTime = "09:00",
  datePlaceholder = "Date",
  timePlaceholder = "Time",
}: {
  value: Date | null;
  onChange: (d: Date | null) => void;
  name?: string;
  min?: Date | null;
  max?: Date | null;
  disabled?: boolean;
  defaultTime?: string;
  datePlaceholder?: string;
  timePlaceholder?: string;
}) {
  const time = value ? `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}` : null;
  const combine = (d: Date | null, t: string | null) => {
    if (!d) return null;
    const [hh, mm] = (t ?? defaultTime).split(":").map(Number);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh ?? 0, mm ?? 0);
  };
  return (
    <div className="grid grid-cols-[1fr_auto] gap-2">
      {name && <input type="hidden" name={name} value={value ? value.toISOString() : ""} />}
      <DatePicker value={value ? startOfDay(value) : null} onChange={(d) => onChange(combine(d, time))} min={min} max={max} disabled={disabled} placeholder={datePlaceholder} />
      <TimePicker value={time} onChange={(t) => onChange(combine(value ?? startOfDay(new Date()), t))} disabled={disabled || !value} placeholder={timePlaceholder} className="w-[8.5rem]" />
    </div>
  );
}
