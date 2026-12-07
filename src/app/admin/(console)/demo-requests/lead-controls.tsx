"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/form";
import { useAction } from "@/components/app/use-action";
import { updateDemoRequestAction } from "../../actions";

type Status = "NEW" | "CONTACTED" | "SCHEDULED" | "CONVERTED" | "CLOSED";

export function LeadStatus({ id, status }: { id: string; status: string }) {
  const { run, pending } = useAction(updateDemoRequestAction);
  return (
    <Select aria-label="Lead status" value={status} disabled={pending} onChange={(e) => run(id, { status: e.target.value as Status })} className="w-36">
      <option value="NEW">New</option>
      <option value="CONTACTED">Contacted</option>
      <option value="SCHEDULED">Demo scheduled</option>
      <option value="CONVERTED">Became a vendor</option>
      <option value="CLOSED">Closed</option>
    </Select>
  );
}

export function LeadNotes({ id, notes }: { id: string; notes: string | null }) {
  const [value, setValue] = React.useState(notes ?? "");
  const { run, pending } = useAction(updateDemoRequestAction);
  const dirty = value !== (notes ?? "");
  return (
    <div className="flex flex-col gap-2">
      <Textarea value={value} onChange={(e) => setValue(e.target.value)} placeholder="Internal notes (not shared with the lead)" aria-label="Internal notes" maxLength={2000} className="min-h-[64px]" />
      {dirty && (
        <div className="flex justify-end">
          <Button size="sm" variant="secondary" loading={pending} onClick={() => run(id, { notes: value })}>
            Save note
          </Button>
        </div>
      )}
    </div>
  );
}
