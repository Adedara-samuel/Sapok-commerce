"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useStore } from "./provider";

export function TrackForm() {
  const { href, customer } = useStore();
  const router = useRouter();
  const [v, setV] = React.useState("");
  const [err, setErr] = React.useState<string | null>(null);
  return (
    <form
      className="mt-8 flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const token = v.trim().split("/track/").pop()?.split(/[?#]/)[0] ?? "";
        if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return setErr("That doesn't look like a tracking link or code.");
        router.push(href(`/track/${token}`));
      }}
    >
      <input className="sf-input" value={v} onChange={(e) => { setV(e.target.value); setErr(null); }} placeholder="Tracking link or code" aria-label="Tracking link or code" />
      {err && <p className="text-left text-sm text-red-600">{err}</p>}
      <button className="sf-btn">Track order</button>
      {customer && (
        <button type="button" className="text-sm underline underline-offset-4" onClick={() => router.push(href("/account"))}>
          View my orders instead
        </button>
      )}
    </form>
  );
}
