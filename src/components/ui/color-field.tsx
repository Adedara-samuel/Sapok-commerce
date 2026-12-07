"use client";

import * as React from "react";
import { Popover } from "radix-ui";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const SWATCHES = [
  "#111111", "#2b2b2b", "#555555", "#8a8a8a", "#d4d4d4", "#ffffff",
  "#0a8f74", "#14532d", "#16a34a", "#65a30d", "#ca8a04", "#b08d57",
  "#c2410c", "#dc2626", "#be185d", "#db2777", "#e8a0b4", "#fdf2f8",
  "#7c3aed", "#4338ca", "#2563eb", "#0284c7", "#0891b2", "#0f172a",
  "#faf8f5", "#f5f0e8", "#fff7ed", "#f0fdf4", "#eff6ff", "#f8fafc",
];

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Design-system colour picker (no native browser colour dialog). Value is #rrggbb. */
export function ColorField({ value, onChange, label, id, disabled }: { value: string; onChange: (hex: string) => void; label: string; id?: string; disabled?: boolean }) {
  const [text, setText] = React.useState(value);
  React.useEffect(() => setText(value), [value]);
  const commit = (v: string) => {
    const hex = v.startsWith("#") ? v : `#${v}`;
    if (HEX.test(hex)) onChange(hex.toLowerCase());
    else setText(value);
  };
  return (
    <Popover.Root>
      <Popover.Trigger asChild disabled={disabled}>
        <button
          type="button"
          id={id}
          aria-label={`${label}: ${value}`}
          className="flex h-9 w-full items-center gap-2.5 rounded-md border border-line-strong bg-surface px-2.5 text-left text-sm text-ink shadow-sm outline-none transition-colors hover:border-faint focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/15 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="size-5 shrink-0 rounded border border-line" style={{ background: value }} aria-hidden />
          <span className="min-w-0 flex-1 truncate">{label}</span>
          <span className="font-mono text-xs uppercase text-muted">{value}</span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={6} align="start" className="z-[60] w-[248px] rounded-lg border border-line bg-surface p-3 shadow-lg data-[state=open]:animate-fade-in">
          <div className="grid grid-cols-6 gap-1.5" role="listbox" aria-label={`${label} swatches`}>
            {SWATCHES.map((s) => {
              const on = s.toLowerCase() === value.toLowerCase();
              return (
                <button
                  key={s}
                  type="button"
                  role="option"
                  aria-selected={on}
                  aria-label={s}
                  onClick={() => onChange(s)}
                  className={cn("grid size-8 place-items-center rounded-md border border-line outline-none transition-transform hover:scale-105 focus-visible:ring-3 focus-visible:ring-brand/30", on && "ring-2 ring-brand ring-offset-1 ring-offset-surface")}
                  style={{ background: s }}
                >
                  {on && <Check className="size-3.5" style={{ color: luminance(s) > 0.55 ? "#111" : "#fff" }} />}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="size-8 shrink-0 rounded-md border border-line" style={{ background: HEX.test(text) ? text : value }} aria-hidden />
            <input
              value={text}
              onChange={(e) => setText(e.target.value.trim().slice(0, 7))}
              onBlur={() => commit(text)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commit(text);
                }
              }}
              aria-label={`${label} hex value`}
              spellCheck={false}
              className="h-8 w-full rounded-md border border-line-strong bg-surface px-2 font-mono text-sm uppercase text-ink outline-none focus:border-brand focus:ring-3 focus:ring-brand/15"
            />
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
