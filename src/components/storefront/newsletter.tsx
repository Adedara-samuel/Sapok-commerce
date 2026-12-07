"use client";

import * as React from "react";
import { toast } from "sonner";
import { useStore } from "./provider";

export function NewsletterForm() {
  const { actions, site } = useStore();
  const [email, setEmail] = React.useState("");
  const [pending, start] = React.useTransition();
  const [done, setDone] = React.useState(false);
  if (done) return <p className="mt-5 text-sm font-medium">You&apos;re subscribed. Thank you!</p>;
  return (
    <form
      className="mx-auto mt-5 flex max-w-md flex-col gap-2 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await actions.newsletter(site, email);
          if (r.ok) setDone(true);
          else toast.error(r.error);
        });
      }}
    >
      <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" aria-label="Email address" className="sf-input" />
      <button className="sf-btn shrink-0" disabled={pending}>
        {pending ? "Subscribing…" : "Subscribe"}
      </button>
    </form>
  );
}
