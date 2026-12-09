"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OjaLogo } from "@/components/app/brand";
import { ThemeToggle } from "@/components/app/shell";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/features", label: "Features" },
  { href: "/templates", label: "Templates" },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQ" },
];

export function SiteHeader({ demoEnabled }: { demoEnabled: boolean }) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4">
      <div
        className={cn(
          "mx-auto flex h-14 max-w-6xl items-center gap-6 rounded-2xl border px-3 pl-4 transition-all duration-300",
          scrolled || open ? "border-line bg-surface/85 shadow-md backdrop-blur-xl" : "border-transparent bg-transparent",
        )}
      >
        <Link href="/" aria-label="Oja home">
          <OjaLogo />
        </Link>
        <nav className="hidden flex-1 items-center gap-1 md:flex" aria-label="Main">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={pathname === l.href ? "page" : undefined} className={cn("rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-surface-2 hover:text-ink", pathname === l.href ? "bg-brand-soft text-brand" : "text-ink-2")}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 md:ml-0">
          <ThemeToggle />
          <Link href="/vendor/login" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-ink-2 hover:bg-surface-2 hover:text-ink sm:inline-flex">
            Sign in
          </Link>
          {demoEnabled && (
            <Button asChild size="sm" variant="secondary" className="hidden lg:inline-flex">
              <a href="/demo">Live demo</a>
            </Button>
          )}
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link href="/book-demo">
              Book a demo <ArrowRight />
            </Link>
          </Button>
          <button className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 md:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="mx-auto mt-2 max-w-6xl rounded-2xl border border-line bg-surface p-3 shadow-lg md:hidden" aria-label="Mobile">
          <ul className="flex flex-col">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-[15px] font-medium text-ink hover:bg-surface-2">
                  {l.label}
                </a>
              </li>
            ))}
            {demoEnabled && (
              <li>
                <a href="/demo" className="block rounded-lg px-3 py-2.5 text-[15px] font-medium text-ink hover:bg-surface-2">
                  Live demo
                </a>
              </li>
            )}
            <li>
              <Link href="/vendor/login" className="block rounded-lg px-3 py-2.5 text-[15px] font-medium text-ink hover:bg-surface-2">
                Store owner sign in
              </Link>
            </li>
          </ul>
          <Button asChild className="mt-2 w-full">
            <Link href="/book-demo">Book a demo</Link>
          </Button>
        </nav>
      )}
    </header>
  );
}
