"use client";

import * as React from "react";
import type { ActionResult } from "@/server/http";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Avatar } from "@/components/ui/primitives";
import { useAction } from "./use-action";
import { formatDateTime, cn } from "@/lib/utils";

export type ThreadMessage = { id: string; authorType: string; authorName: string; body: string; createdAt: string };

export function TicketThread({ messages, viewer }: { messages: ThreadMessage[]; viewer: "platform_user" | "vendor_user" }) {
  return (
    <ol className="flex flex-col gap-4">
      {messages.map((m) => {
        const mine = m.authorType === viewer;
        return (
          <li key={m.id} className={cn("flex gap-3", mine && "flex-row-reverse")}>
            <Avatar name={m.authorName} size={30} />
            <div className={cn("max-w-[85%] rounded-xl border px-4 py-3", mine ? "border-brand/20 bg-brand-soft/60" : "border-line bg-surface")}>
              <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
                <span className="font-semibold text-ink">{m.authorName}</span>
                <span className="text-muted">{formatDateTime(m.createdAt)}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink">{m.body}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function ReplyBox({ ticketId, reply, disabled }: { ticketId: string; reply: (id: string, body: string) => Promise<ActionResult<unknown>>; disabled?: string }) {
  const [body, setBody] = React.useState("");
  const { run, pending } = useAction(reply, { onSuccess: () => setBody("") });
  if (disabled) return <p className="text-sm text-muted">{disabled}</p>;
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (body.trim()) run(ticketId, body);
      }}
    >
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a reply…" maxLength={5000} aria-label="Reply" />
      <div className="flex justify-end">
        <Button type="submit" loading={pending} disabled={!body.trim()}>
          Send reply
        </Button>
      </div>
    </form>
  );
}

export function TicketStatusSelect({ ticketId, status, setStatus }: { ticketId: string; status: string; setStatus: (id: string, s: "OPEN" | "PENDING" | "RESOLVED" | "CLOSED") => Promise<ActionResult<unknown>> }) {
  const { run, pending } = useAction(setStatus);
  return (
    <Select aria-label="Ticket status" value={status} disabled={pending} onChange={(e) => run(ticketId, e.target.value as "OPEN")} className="w-44">
      <option value="OPEN">Open</option>
      <option value="PENDING">Awaiting vendor</option>
      <option value="RESOLVED">Resolved</option>
      <option value="CLOSED">Closed</option>
    </Select>
  );
}

export function NewTicketForm({ open: openTicket, onDone }: { open: (input: { subject: string; body: string }) => Promise<ActionResult<{ id: string }>>; onDone?: (id: string) => void }) {
  const [subject, setSubject] = React.useState("");
  const [body, setBody] = React.useState("");
  const { run, pending, fields } = useAction(openTicket, {
    onSuccess: (d) => {
      setSubject("");
      setBody("");
      onDone?.(d.id);
    },
  });
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run({ subject, body });
      }}
    >
      <Field label="Subject" htmlFor="t-subject" error={fields.subject} required>
        <Input id="t-subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={140} />
      </Field>
      <Field label="How can we help?" htmlFor="t-body" error={fields.body} required hint="Include order numbers or steps to reproduce if relevant. Never share passwords or API secret keys.">
        <Textarea id="t-body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} className="min-h-[140px]" />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" loading={pending}>
          Send to SAPOK support
        </Button>
      </div>
    </form>
  );
}
