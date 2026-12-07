"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FlaskConical, RotateCcw, Shuffle } from "lucide-react";
import { toast } from "sonner";
import { demoResetAction } from "./actions";

/** Persistent DEMO MODE indicator shown on every demo screen. */
export function DemoBanner({ who }: { who: string }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  return (
    <div className="sticky top-0 z-[45] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-amber-400 px-4 py-1.5 text-center text-[12.5px] font-medium text-black" role="status">
      <span className="inline-flex items-center gap-1.5 font-bold tracking-wide">
        <FlaskConical className="size-3.5" /> DEMO MODE
      </span>
      <span className="hidden sm:inline">Sample data · simulated payments · nothing here is real. You&apos;re viewing as {who}.</span>
      <span className="flex items-center gap-3">
        <Link href="/demo" className="inline-flex items-center gap-1 underline underline-offset-2">
          <Shuffle className="size-3.5" /> Switch role
        </Link>
        <button
          className="inline-flex items-center gap-1 underline underline-offset-2 disabled:opacity-60"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await demoResetAction();
              if (r.ok) {
                toast.success("Demo data reset");
                router.refresh();
              } else toast.error(r.error);
            })
          }
        >
          <RotateCcw className="size-3.5" /> {pending ? "Resetting…" : "Reset data"}
        </button>
      </span>
    </div>
  );
}
