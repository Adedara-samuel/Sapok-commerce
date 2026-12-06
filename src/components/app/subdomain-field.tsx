"use client";

import * as React from "react";
import { Check, Loader2, X } from "lucide-react";
import type { ActionResult } from "@/server/http";
import type { Availability } from "@/server/tenancy/domains";
import { validateSubdomainFormat } from "@/lib/slug";
import { Field, Input } from "@/components/ui/form";
import { cn } from "@/lib/utils";

export type SubdomainState = { status: "idle" | "checking" | "available" | "unavailable" | "error"; reason?: string; suggestions?: string[] };

/**
 * Editable store subdomain with live availability. The client check is a
 * convenience; the server re-validates on save and the unique index is final.
 */
export function SubdomainField({
  value,
  onChange,
  rootDomain,
  check,
  city,
  currentLabel,
  error,
  onState,
  id = "subdomain",
}: {
  value: string;
  onChange: (v: string) => void;
  rootDomain: string;
  check: (label: string, city?: string) => Promise<ActionResult<Availability>>;
  city?: string;
  /** the tenant's current label (renames): shown as available without a lookup */
  currentLabel?: string;
  error?: string;
  onState?: (s: SubdomainState) => void;
  id?: string;
}) {
  const [state, setState] = React.useState<SubdomainState>({ status: "idle" });
  const seq = React.useRef(0);

  React.useEffect(() => {
    onState?.(state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  React.useEffect(() => {
    const label = value.trim();
    if (!label) return setState({ status: "idle" });
    if (currentLabel && label === currentLabel) return setState({ status: "available", reason: "This is the current address" });
    const fmt = validateSubdomainFormat(label);
    if (!fmt.ok) return setState({ status: "unavailable", reason: fmt.reason });
    setState({ status: "checking" });
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      try {
        const res = await check(label, city);
        if (mine !== seq.current) return;
        if (!res.ok) setState({ status: "error", reason: res.error });
        else setState(res.data.available ? { status: "available" } : { status: "unavailable", reason: res.data.reason, suggestions: res.data.suggestions });
      } catch {
        if (mine === seq.current) setState({ status: "error", reason: "Couldn't check availability. It will be checked again when you save." });
      }
    }, 350);
    return () => clearTimeout(t);
  }, [value, city, check, currentLabel]);

  const icon =
    state.status === "checking" ? (
      <Loader2 className="size-4 animate-spin text-muted" />
    ) : state.status === "available" ? (
      <Check className="size-4 text-success" />
    ) : state.status === "unavailable" ? (
      <X className="size-4 text-danger-strong" />
    ) : null;

  return (
    <Field
      label="Store address"
      htmlFor={id}
      required
      error={error ?? (state.status === "unavailable" || state.status === "error" ? state.reason : null)}
      hint={state.status === "available" ? state.reason ?? "Available" : "Lowercase letters, numbers and hyphens. 3–48 characters."}
    >
      <div
        className={cn(
          "flex h-9 items-stretch overflow-hidden rounded-md border bg-surface shadow-sm focus-within:ring-3",
          state.status === "unavailable" || error ? "border-danger-strong focus-within:ring-danger-strong/15" : "border-line-strong focus-within:border-brand focus-within:ring-brand/15",
        )}
      >
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 48))}
          className="h-full min-w-0 flex-1 rounded-none border-0 font-mono shadow-none focus:ring-0"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={state.status === "unavailable" || !!error || undefined}
        />
        <span className="flex shrink-0 items-center gap-2 border-l border-line bg-surface-2 px-3 font-mono text-[13px] text-muted">
          .{rootDomain}
          {icon && <span aria-live="polite">{icon}</span>}
        </span>
      </div>
      {state.status === "unavailable" && state.suggestions && state.suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
          <span className="text-muted">Try:</span>
          {state.suggestions.map((s) => (
            <button key={s} type="button" onClick={() => onChange(s)} className="rounded-full border border-line px-2 py-0.5 font-mono text-ink-2 hover:border-brand hover:text-brand">
              {s}
            </button>
          ))}
        </div>
      )}
    </Field>
  );
}
