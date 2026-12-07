"use client";

import Link from "next/link";
import { useStore } from "@/components/storefront/provider";

export default function StoreNotFound() {
  const { href } = useStore();
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="sf-muted text-sm font-semibold uppercase tracking-widest">404</p>
      <h1 className="sf-h mt-2 text-3xl">We couldn&apos;t find that page</h1>
      <p className="sf-muted mt-3">It may have moved or is no longer available.</p>
      <Link href={href("/")} className="sf-btn mt-8">
        Back to the store
      </Link>
    </div>
  );
}
