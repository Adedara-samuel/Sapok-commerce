"use client";

import * as React from "react";
import { Copy, KeyRound, Link2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/primitives";
import { ConfirmDialog, Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { ImageUploader, type UploadedImage } from "@/components/app/image-uploader";
import { useAction } from "@/components/app/use-action";
import { grantDemoPassAction, reissueDemoLinkAction, revokeDemoPassAction, signReceiptUploadAction } from "../../actions";

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Link copied");
  } catch {
    toast.error("Couldn't copy. Select the link and copy it by hand.");
  }
}

/** The private link, shown once after granting or reissuing. */
function LinkBox({ url, emailed, email }: { url: string; emailed?: boolean; email?: string }) {
  return (
    <div className="flex flex-col gap-3">
      <Notice tone="success" title="Access granted">
        {emailed ? `We've emailed this link to ${email}. ` : email ? `The email to ${email} wasn't sent, so send them this link yourself (WhatsApp is fine). ` : ""}
        Anyone with the link can open the demo until it expires, so send it only to the person who paid.
      </Notice>
      <div className="flex gap-2">
        <Input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Private demo link" className="font-mono text-xs" />
        <Button type="button" variant="secondary" onClick={() => copy(url)}>
          <Copy /> Copy
        </Button>
      </div>
    </div>
  );
}

export function GrantDemoDialog({ defaultAmountNaira, defaultDays }: { defaultAmountNaira: number; defaultDays: number }) {
  const blank = { name: "", email: "", amountNaira: String(defaultAmountNaira), days: String(defaultDays), note: "" };
  const [open, setOpen] = React.useState(false);
  const [f, setF] = React.useState(blank);
  const [receipt, setReceipt] = React.useState<UploadedImage[]>([]);
  const [sendEmail, setSendEmail] = React.useState(true);
  const [done, setDone] = React.useState<{ accessUrl: string; emailDelivered: boolean; email: string } | null>(null);
  const { run, pending, fields, error } = useAction(grantDemoPassAction, { success: false });
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  const reset = () => {
    setF(blank);
    setReceipt([]);
    setSendEmail(true);
    setDone(null);
  };

  const submit = async () => {
    if (!receipt[0]) {
      toast.error("Upload the payment receipt first");
      return;
    }
    const r = await run({ name: f.name, email: f.email, amountNaira: Number(f.amountNaira), days: Number(f.days), note: f.note, receiptUrl: receipt[0].url, sendEmail });
    if (r.ok) setDone({ ...r.data, email: f.email.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button>
          <Plus /> Grant access
        </Button>
      </DialogTrigger>
      <DialogContent
        size="lg"
        title={done ? "Demo access granted" : "Grant demo access"}
        description={done ? undefined : "For someone who paid outside Paystack, for example by bank transfer. Check the money is in your account before granting."}
        footer={
          done ? (
            <DialogClose asChild>
              <Button>Done</Button>
            </DialogClose>
          ) : (
            <>
              <DialogClose asChild>
                <Button variant="secondary" disabled={pending}>Cancel</Button>
              </DialogClose>
              <Button loading={pending} onClick={submit}>
                <KeyRound /> Grant access
              </Button>
            </>
          )
        }
      >
        {done ? (
          <LinkBox url={done.accessUrl} emailed={done.emailDelivered} email={done.email} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {error && !Object.keys(fields).length && <Notice tone="danger" className="sm:col-span-2">{error}</Notice>}
            <Field label="Their name" htmlFor="dp-name" required error={fields.name}>
              <Input id="dp-name" value={f.name} onChange={set("name")} autoComplete="off" />
            </Field>
            <Field label="Their email" htmlFor="dp-email" required error={fields.email} hint="The access link is sent here.">
              <Input id="dp-email" type="email" value={f.email} onChange={set("email")} autoComplete="off" />
            </Field>
            <Field label="Amount paid (₦)" htmlFor="dp-amount" required error={fields.amountNaira}>
              <Input id="dp-amount" type="number" min={0} step="1" value={f.amountNaira} onChange={set("amountNaira")} />
            </Field>
            <Field label="Access for (days)" htmlFor="dp-days" required error={fields.days}>
              <Input id="dp-days" type="number" min={1} max={365} step="1" value={f.days} onChange={set("days")} />
            </Field>
            <Field label="Payment receipt" required error={fields.receiptUrl} className="sm:col-span-2" hint="A screenshot or photo of the transfer receipt.">
              <ImageUploader value={receipt} onChange={setReceipt} sign={signReceiptUploadAction} single />
            </Field>
            <Field label="Note (optional)" htmlFor="dp-note" className="sm:col-span-2" error={fields.note}>
              <Textarea id="dp-note" value={f.note} onChange={set("note")} maxLength={500} placeholder="e.g. GTBank transfer, sender name, date" className="min-h-[60px]" />
            </Field>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-2 sm:col-span-2">
              <Checkbox checked={sendEmail} onCheckedChange={(v) => setSendEmail(v === true)} /> Email the access link to them
            </label>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function PassActions({ id, active }: { id: string; active: boolean }) {
  const [url, setUrl] = React.useState<string | null>(null);
  const reissue = useAction(reissueDemoLinkAction, { onSuccess: (d) => setUrl(d.accessUrl) });
  const revoke = useAction(revokeDemoPassAction);
  if (!active) return null;
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2">
        <ConfirmDialog
          tone="primary"
          title="Create a new access link?"
          description="Use this if they lost the link or need it again. The old link stops working, and they'll need to open the new link once on each of their devices."
          confirmLabel="Create link"
          onConfirm={async () => (await reissue.run(id)).ok}
          trigger={
            <Button variant="secondary" size="sm" loading={reissue.pending}>
              <Link2 /> New link
            </Button>
          }
        />
        <ConfirmDialog
          title="End this demo access now?"
          description="They will no longer be able to open the demo."
          confirmLabel="End access"
          onConfirm={async () => (await revoke.run(id)).ok}
          trigger={
            <Button variant="ghost" size="sm" loading={revoke.pending}>
              End access
            </Button>
          }
        />
      </div>
      {url && (
        <div className="flex w-full max-w-sm gap-2">
          <Input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="New private demo link" className="h-8 font-mono text-xs" />
          <Button type="button" size="sm" variant="secondary" onClick={() => copy(url)}>
            <Copy />
          </Button>
        </div>
      )}
    </div>
  );
}
