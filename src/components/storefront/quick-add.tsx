"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, ShoppingBag } from "lucide-react";
import { useStore } from "./provider";

export function QuickAdd({ variantId, hasVariants, productUrl, compact }: { variantId: string | null; hasVariants: boolean; productUrl: string; compact?: boolean }) {
  const { addToCart } = useStore();
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const onClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (hasVariants || !variantId) {
      router.push(productUrl);
      return;
    }
    setBusy(true);
    await addToCart(variantId, 1);
    setBusy(false);
  };
  if (compact)
    return (
      <button onClick={onClick} disabled={busy} className="sf-btn sf-btn-sm relative z-10" aria-label={hasVariants ? "Choose options" : "Add to cart"}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} {hasVariants ? "Options" : "Add"}
      </button>
    );
  return (
    <button onClick={onClick} disabled={busy} className="sf-btn sf-btn-sm relative z-10 w-full shadow-md">
      {busy ? <Loader2 className="size-4 animate-spin" /> : <ShoppingBag className="size-4" />}
      {hasVariants ? "Choose options" : "Add to cart"}
    </button>
  );
}
