"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, ShoppingBag } from "lucide-react";
import { useStore } from "./provider";

export function QuickAdd({ variantId, hasVariants, productUrl, compact, round }: { variantId: string | null; hasVariants: boolean; productUrl: string; compact?: boolean; round?: boolean }) {
  const { addToCart } = useStore();
  const router = useRouter();
  const [state, setState] = React.useState<"idle" | "busy" | "added">("idle");
  React.useEffect(() => {
    if (state !== "added") return;
    const t = setTimeout(() => setState("idle"), 1600);
    return () => clearTimeout(t);
  }, [state]);
  const onClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (hasVariants || !variantId) {
      router.push(productUrl);
      return;
    }
    setState("busy");
    const ok = await addToCart(variantId, 1, { openDrawer: false });
    setState(ok ? "added" : "idle");
  };
  const icon = state === "busy" ? <Loader2 className="size-4 animate-spin" /> : state === "added" ? <Check className="sf-pop size-4" /> : compact ? <Plus className="size-4" /> : <ShoppingBag className="size-4" />;
  if (round) {
    return (
      <button
        onClick={onClick}
        disabled={state === "busy"}
        className="grid size-9 place-items-center rounded-full shadow-lg transition-transform hover:scale-110 active:scale-95 disabled:opacity-70"
        style={{ background: "var(--s-primary)", color: "var(--s-primary-text)" }}
        aria-label={hasVariants ? "Choose options" : state === "added" ? "Added to cart" : "Add to cart"}
        aria-live="polite"
      >
        {state === "busy" ? <Loader2 className="size-4 animate-spin" /> : state === "added" ? <Check className="sf-pop size-4" /> : <Plus className="size-4.5" strokeWidth={2.5} />}
      </button>
    );
  }
  const label = hasVariants ? (compact ? "Options" : "Choose options") : state === "added" ? "Added" : compact ? "Add" : "Add to cart";
  return (
    <button onClick={onClick} disabled={state === "busy"} className={compact ? "sf-btn sf-btn-sm relative z-10" : "sf-btn sf-btn-sm relative z-10 w-full shadow-md backdrop-blur"} aria-label={hasVariants ? "Choose options" : "Add to cart"} aria-live="polite">
      {icon} {label}
    </button>
  );
}
