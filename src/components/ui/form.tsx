"use client";

import * as React from "react";
import { Checkbox as CheckboxPrimitive, Select as SelectPrimitive, Switch as SwitchPrimitive } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const fieldBase =
  "w-full rounded-md border border-line-strong bg-surface px-3 text-sm text-ink shadow-sm placeholder:text-faint transition-colors focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/15 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted aria-[invalid=true]:border-danger-strong aria-[invalid=true]:focus:ring-danger-strong/15";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { leading?: React.ReactNode; trailing?: React.ReactNode }>(
  function Input({ className, leading, trailing, ...props }, ref) {
    if (!leading && !trailing) return <input ref={ref} className={cn(fieldBase, "h-9", className)} {...props} />;
    return (
      <div className="relative flex items-center">
        {leading && <span className="pointer-events-none absolute left-3 flex items-center text-sm text-muted [&_svg]:size-4">{leading}</span>}
        <input ref={ref} className={cn(fieldBase, "h-9", leading && "pl-9", trailing && "pr-10", className)} {...props} />
        {trailing && <span className="absolute right-2 flex items-center text-sm text-muted">{trailing}</span>}
      </div>
    );
  },
);

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(fieldBase, "min-h-[88px] py-2 leading-relaxed", className)} {...props} />;
});

/* ── Select ──────────────────────────────────────────────────────────────
 * Design-system dropdown (Radix) with the familiar <select> API:
 * pass <option value>label</option> children and read e.target.value in onChange.
 * Never renders the browser's native option list.
 */
const EMPTY = "__sc_empty__"; // Radix items can't use "" as a value
type Opt = { value: string; label: React.ReactNode; disabled?: boolean };

function collectOptions(children: React.ReactNode, out: Opt[] = []): Opt[] {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const el = child as React.ReactElement<{ value?: string | number; children?: React.ReactNode; disabled?: boolean }>;
    if (el.type === React.Fragment || el.type === "optgroup") collectOptions(el.props.children, out);
    else if (el.type === "option") {
      const v = el.props.value ?? (typeof el.props.children === "string" ? el.props.children : "");
      out.push({ value: String(v), label: el.props.children, disabled: el.props.disabled });
    }
  });
  return out;
}

type SelectProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (e: { target: { value: string; name?: string } }) => void;
  children: React.ReactNode;
  className?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
};

export function Select({ value, defaultValue, onChange, children, className, id, name, disabled, required, placeholder = "Select…", ...aria }: SelectProps) {
  const options = collectOptions(children);
  const enc = (v: string | undefined) => (v === undefined ? undefined : v === "" ? EMPTY : v);
  const [inner, setInner] = React.useState(enc(defaultValue ?? options[0]?.value));
  const current = value !== undefined ? enc(value) : inner;
  return (
    <SelectPrimitive.Root
      value={current}
      disabled={disabled}
      required={required}
      name={name}
      onValueChange={(v) => {
        const real = v === EMPTY ? "" : v;
        if (value === undefined) setInner(v);
        onChange?.({ target: { value: real, name } });
      }}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={aria["aria-label"]}
        aria-invalid={aria["aria-invalid"]}
        className={cn(fieldBase, "flex h-9 items-center justify-between gap-2 pr-2.5 text-left data-[placeholder]:text-faint", className)}
      >
        <span className="min-w-0 flex-1 truncate">
          <SelectPrimitive.Value placeholder={placeholder} />
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="size-4 shrink-0 text-muted" aria-hidden />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="z-[60] max-h-[min(320px,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-line bg-surface shadow-lg data-[state=open]:animate-fade-in"
        >
          <SelectPrimitive.ScrollUpButton className="flex h-6 items-center justify-center text-muted">
            <ChevronDown className="size-4 rotate-180" />
          </SelectPrimitive.ScrollUpButton>
          <SelectPrimitive.Viewport className="p-1">
            {options.map((o) => (
              <SelectPrimitive.Item
                key={o.value}
                value={enc(o.value)!}
                disabled={o.disabled}
                className="relative flex cursor-pointer select-none items-center rounded-md py-1.5 pl-8 pr-3 text-sm text-ink outline-none data-[disabled]:pointer-events-none data-[highlighted]:bg-surface-2 data-[state=checked]:font-medium data-[state=checked]:text-brand data-[disabled]:opacity-50"
              >
                <SelectPrimitive.ItemIndicator className="absolute left-2.5 inline-flex">
                  <Check className="size-4 text-brand" />
                </SelectPrimitive.ItemIndicator>
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
          <SelectPrimitive.ScrollDownButton className="flex h-6 items-center justify-center text-muted">
            <ChevronDown className="size-4" />
          </SelectPrimitive.ScrollDownButton>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-[13px] font-medium text-ink", className)} {...props} />;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
  aside,
}: {
  label?: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: string | null;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {(label || aside) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <Label htmlFor={htmlFor}>
              {label}
              {required && <span className="ml-0.5 text-danger-strong" aria-hidden>*</span>}
            </Label>
          )}
          {aside}
        </div>
      )}
      {children}
      {error ? (
        <p className="text-xs text-danger-strong" role="alert">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Checkbox({ className, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      className={cn(
        "peer grid size-4 shrink-0 place-items-center rounded-[4px] border border-line-strong bg-surface shadow-sm transition-colors data-[state=checked]:border-brand data-[state=checked]:bg-brand data-[state=checked]:text-brand-ink data-[state=indeterminate]:border-brand data-[state=indeterminate]:bg-brand data-[state=indeterminate]:text-brand-ink disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator>
        {props.checked === "indeterminate" ? <span className="block h-0.5 w-2 rounded bg-current" /> : <Check className="size-3" strokeWidth={3} />}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-line-strong transition-colors data-[state=checked]:bg-brand disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-4 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-[17px]" />
    </SwitchPrimitive.Root>
  );
}

/** Money input in major units that reports minor units. */
export function MoneyInput({
  value,
  onChange,
  currency = "NGN",
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: number | null; onChange: (minor: number | null) => void; currency?: string }) {
  const [text, setText] = React.useState(value == null ? "" : (value / 100).toString());
  React.useEffect(() => {
    const parsed = text === "" ? null : Math.round(Number(text.replace(/,/g, "")) * 100);
    if (parsed !== value) setText(value == null ? "" : (value / 100).toString());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const symbol = currency === "NGN" ? "₦" : currency;
  return (
    <Input
      inputMode="decimal"
      leading={<span className="text-[13px] font-medium">{symbol}</span>}
      value={text}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, "");
        setText(t);
        const n = Number(t.replace(/,/g, ""));
        onChange(t === "" || Number.isNaN(n) ? null : Math.round(n * 100));
      }}
      {...props}
    />
  );
}
