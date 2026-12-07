"use client";

import * as React from "react";
import { toast } from "sonner";
import type { AddressData } from "@/lib/storefront/types";
import { NIGERIAN_STATES } from "@/lib/nigeria";
import { Select } from "@/components/ui/form";
import { useStore } from "./provider";

type Draft = { label: string; recipient: string; phone: string; line1: string; line2: string; area: string; city: string; state: string; landmark: string; instructions: string; isDefault: boolean };

const blank = (name = ""): Draft => ({ label: "", recipient: name, phone: "", line1: "", line2: "", area: "", city: "", state: "", landmark: "", instructions: "", isDefault: false });

export function AddressForm({ address, onSaved, onCancel, defaultName }: { address?: AddressData | null; onSaved: (id: string) => void; onCancel?: () => void; defaultName?: string }) {
  const { actions, site } = useStore();
  const [f, setF] = React.useState<Draft>(() =>
    address
      ? { label: address.label ?? "", recipient: address.recipient, phone: address.phone, line1: address.line1, line2: address.line2 ?? "", area: address.area ?? "", city: address.city, state: address.state, landmark: address.landmark ?? "", instructions: address.instructions ?? "", isDefault: address.isDefault }
      : blank(defaultName),
  );
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [pending, start] = React.useTransition();
  const set = (k: keyof Draft, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));
  const field = (k: keyof Draft, label: string, opts: { required?: boolean; type?: string; auto?: string; className?: string } = {}) => (
    <label className={`flex flex-col gap-1.5 ${opts.className ?? ""}`}>
      <span className="sf-label">
        {label}
        {opts.required && " *"}
      </span>
      <input className="sf-input" type={opts.type ?? "text"} autoComplete={opts.auto} value={String(f[k])} onChange={(e) => set(k, e.target.value)} aria-invalid={!!errors[k] || undefined} />
      {errors[k] && <span className="text-xs text-red-600">{errors[k]}</span>}
    </label>
  );

  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await actions.saveAddress(site, address?.id ?? null, f);
          if (r.ok) {
            setErrors({});
            toast.success("Address saved");
            onSaved(r.data.id);
          } else {
            setErrors(r.fields ?? {});
            toast.error(r.error);
          }
        });
      }}
    >
      {field("recipient", "Full name", { required: true, auto: "name" })}
      {field("phone", "Phone number", { required: true, type: "tel", auto: "tel" })}
      {field("line1", "Street address", { required: true, auto: "address-line1", className: "sm:col-span-2" })}
      {field("line2", "Apartment, suite (optional)", { auto: "address-line2", className: "sm:col-span-2" })}
      {field("area", "Area / neighbourhood")}
      {field("city", "City", { required: true, auto: "address-level2" })}
      <label className="flex flex-col gap-1.5">
        <span className="sf-label">State *</span>
        <Select value={f.state} onChange={(e) => set("state", e.target.value)} aria-label="State" aria-invalid={!!errors.state} placeholder="Choose a state" className="h-11">
          <option value="">Choose a state</option>
          {NIGERIAN_STATES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
        {errors.state && <span className="text-xs text-red-600">{errors.state}</span>}
      </label>
      {field("landmark", "Nearest landmark")}
      <label className="flex flex-col gap-1.5 sm:col-span-2">
        <span className="sf-label">Delivery instructions</span>
        <textarea className="sf-input" value={f.instructions} onChange={(e) => set("instructions", e.target.value)} maxLength={300} />
      </label>
      {field("label", "Label (e.g. Home, Office)")}
      <label className="flex items-center gap-2.5 self-end pb-3 text-sm">
        <button type="button" role="checkbox" aria-checked={f.isDefault} onClick={() => set("isDefault", !f.isDefault)} className="grid size-5 place-items-center rounded border sf-border" style={f.isDefault ? { background: "var(--s-primary)", borderColor: "var(--s-primary)", color: "var(--s-primary-text)" } : undefined}>
          {f.isDefault && "✓"}
        </button>
        Make this my default address
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <button className="sf-btn" disabled={pending}>
          {pending ? "Saving…" : "Save address"}
        </button>
        {onCancel && (
          <button type="button" className="sf-btn sf-btn-outline" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
