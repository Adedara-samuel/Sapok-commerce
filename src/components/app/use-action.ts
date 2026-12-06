"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ActionResult } from "@/server/http";

type Options<T> = {
  /** Toast the server's success message (or this text). `false` silences it. */
  success?: string | false;
  /** Refresh server components after success (default true). */
  refresh?: boolean;
  onSuccess?: (data: T) => void;
  onError?: (error: string) => void;
};

/**
 * Runs a Server Action that returns ActionResult, tracking pending state and
 * field errors, toasting outcomes and refreshing the route on success.
 */
export function useAction<A extends unknown[], T>(action: (...args: A) => Promise<ActionResult<T>>, opts: Options<T> = {}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const optsRef = React.useRef(opts);
  optsRef.current = opts;

  const run = React.useCallback(
    async (...args: A): Promise<ActionResult<T>> => {
      setPending(true);
      setError(null);
      setFields({});
      try {
        const res = await action(...args);
        const o = optsRef.current;
        if (res.ok) {
          if (o.success !== false) {
            const msg = o.success ?? res.message;
            if (msg) toast.success(msg);
          }
          if (o.refresh !== false) router.refresh();
          o.onSuccess?.(res.data);
        } else {
          setError(res.error);
          setFields(res.fields ?? {});
          toast.error(res.error);
          o.onError?.(res.error);
        }
        return res;
      } catch (e) {
        // Network failure or a thrown redirect we didn't expect to see here.
        const message = e instanceof Error && e.message ? e.message : "Something went wrong. Please try again.";
        if (/NEXT_REDIRECT/.test(message)) throw e;
        setError(message);
        toast.error("We couldn't reach the server. Check your connection and try again.");
        return { ok: false, error: message };
      } finally {
        setPending(false);
      }
    },
    [action, router],
  );

  return { run, pending, fields, error, setFields };
}

/** Reads all named fields of a form into a plain object (repeated names become arrays). */
export function formObject(form: HTMLFormElement) {
  const fd = new FormData(form);
  const out: Record<string, FormDataEntryValue | FormDataEntryValue[]> = {};
  for (const [k, v] of fd.entries()) {
    if (k in out) {
      const prev = out[k];
      out[k] = Array.isArray(prev) ? [...prev, v] : [prev, v];
    } else out[k] = v;
  }
  return out as Record<string, string>;
}
