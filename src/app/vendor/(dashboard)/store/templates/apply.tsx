"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Checkbox } from "@/components/ui/form";
import { useAction } from "@/components/app/use-action";
import { useVendorKit } from "@/components/app/vendor-kit";

export function ApplyTemplate({ templateKey, name, locked, hasSaved, canBill }: { templateKey: string; name: string; locked: boolean; hasSaved: boolean; canBill: boolean }) {
  const router = useRouter();
  const { actions, base } = useVendorKit();
  const [open, setOpen] = React.useState(false);
  const [keep, setKeep] = React.useState(hasSaved);
  const { run, pending } = useAction(actions.applyTemplateAction, { onSuccess: () => setOpen(false) });

  if (locked)
    return (
      <Button variant="secondary" size="sm" className="w-full" onClick={() => canBill && router.push(`${base}/billing`)} disabled={!canBill}>
        <Lock /> {canBill ? "Upgrade to use" : "Premium template"}
      </Button>
    );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="w-full">
          Use this template
        </Button>
      </DialogTrigger>
      <DialogContent
        size="sm"
        title={`Switch to ${name}?`}
        description="Your live store changes to this design right away. Products, orders, customers and settings are not affected."
        footer={
          <>
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button loading={pending} onClick={() => run(templateKey, keep)}>
              Apply template
            </Button>
          </>
        }
      >
        {hasSaved && (
          <label className="flex items-start gap-2.5 text-sm text-ink">
            <Checkbox checked={keep} onCheckedChange={(v) => setKeep(v === true)} className="mt-0.5" />
            <span>
              Restore my earlier customisations of {name}
              <span className="block text-xs text-muted">Untick to start from the template&apos;s original design.</span>
            </span>
          </label>
        )}
        <p className="mt-3 text-sm text-muted">Tip: after switching, open the Store editor to add your own images, colours and text.</p>
      </DialogContent>
    </Dialog>
  );
}
