"use client";

import * as React from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Switch } from "@/components/ui/form";
import { useAction } from "@/components/app/use-action";
import { useVendorActions } from "@/components/app/vendor-kit";
import { PasswordInput } from "@/components/app/auth-forms";

export function PaystackForm({ initial }: { initial: { publicKey: string; hasSecret: boolean; secretKeyLast4: string | null; isEnabled: boolean } }) {
  const [publicKey, setPublicKey] = React.useState(initial.publicKey);
  const [secretKey, setSecretKey] = React.useState("");
  const [isEnabled, setIsEnabled] = React.useState(initial.isEnabled || !initial.hasSecret);
  const { run, pending, fields } = useAction(useVendorActions().savePaymentConfigAction, { onSuccess: () => setSecretKey("") });
  const mode = publicKey.startsWith("pk_live_") ? "live" : publicKey.startsWith("pk_test_") ? "test" : null;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run({ publicKey, secretKey, isEnabled });
      }}
    >
      <Field label="Public key" htmlFor="ps-pk" required error={fields.publicKey} hint={mode ? `${mode === "live" ? "Live" : "Test"} mode: ${mode === "live" ? "real payments" : "test cards only; no real money moves"}` : "Starts with pk_test_ or pk_live_"}>
        <Input id="ps-pk" value={publicKey} onChange={(e) => setPublicKey(e.target.value.trim())} className="font-mono" autoComplete="off" spellCheck={false} />
      </Field>
      <Field
        label="Secret key"
        htmlFor="ps-sk"
        required={!initial.hasSecret}
        error={fields.secretKey}
        hint={initial.hasSecret ? `Saved and encrypted (ending ••••${initial.secretKeyLast4}). Leave empty to keep it.` : "Starts with sk_test_ or sk_live_. We verify it with Paystack, then encrypt it."}
      >
        <PasswordInput id="ps-sk" name="secretKey" autoComplete="off" value={secretKey} onChange={(e) => setSecretKey(e.target.value.trim())} required={!initial.hasSecret} placeholder={initial.hasSecret ? "••••••••••••••••" : "sk_…"} className="font-mono" />
      </Field>
      <label className="flex items-center justify-between gap-3 rounded-lg border border-line px-4 py-3 text-sm">
        <span>
          <span className="block font-medium text-ink">Accept online payments</span>
          <span className="text-xs text-muted">Turn off to pause checkout payments without removing your keys.</span>
        </span>
        <Switch checked={isEnabled} onCheckedChange={setIsEnabled} />
      </label>
      <div className="flex justify-end">
        <Button type="submit" loading={pending}>
          <KeyRound /> {initial.hasSecret ? "Save changes" : "Verify & connect"}
        </Button>
      </div>
    </form>
  );
}

export function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <div className="flex gap-2">
      <Input readOnly value={value} aria-label={label} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
      <Button
        type="button"
        variant="secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}
