"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, Menu, Store, UserCog, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from "@/components/ui/overlay";
import { SapokLogo } from "@/components/app/brand";
import { ThemeToggle } from "@/components/app/shell";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/#features", label: "Features" },
  { href: "/#templates", label: "Templates" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

export function SiteHeader({ demoEnabled }: { demoEnabled: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className={cn("sticky top-0 z-40 transition-colors", scrolled || open ? "border-b border-line bg-surface/90 backdrop-blur" : "border-b border-transparent")}>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="SAPOK COMMERCE home">
          <SapokLogo />
        </Link>
        <nav className="hidden flex-1 items-center gap-1 md:flex" aria-label="Main">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="rounded-md px-3 py-2 text-sm font-medium text-ink-2 hover:bg-surface-2 hover:text-ink">
              {l.label}
            </a>
          ))}
          {demoEnabled && (
            <a href="/demo" className="rounded-md px-3 py-2 text-sm font-medium text-ink-2 hover:bg-surface-2 hover:text-ink">
              Live demo
            </a>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <ThemeToggle />
          <Dropdown>
            <DropdownTrigger className="hidden items-center gap-1 rounded-md px-3 py-2 text-sm font-medium text-ink-2 outline-none hover:bg-surface-2 hover:text-ink focus-visible:ring-3 focus-visible:ring-brand/30 sm:inline-flex">
              Sign in <ChevronDown className="size-3.5" />
            </DropdownTrigger>
            <DropdownContent>
              <DropdownItem asChild>
                <Link href="/vendor/login">
                  <Store /> Store owners & staff
                </Link>
              </DropdownItem>
              <DropdownItem asChild>
                <Link href="/admin/login">
                  <UserCog /> SAPOK TECH staff
                </Link>
              </DropdownItem>
            </DropdownContent>
          </Dropdown>
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link href="/book-demo">Book a demo</Link>
          </Button>
          <button className="grid size-9 place-items-center rounded-md text-ink-2 hover:bg-surface-2 md:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-line bg-surface px-4 pb-5 pt-2 md:hidden" aria-label="Mobile">
          <ul className="flex flex-col">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} onClick={() => setOpen(false)} className="block rounded-md px-2 py-2.5 text-[15px] font-medium text-ink">
                  {l.label}
                </a>
              </li>
            ))}
            {demoEnabled && (
              <li>
                <a href="/demo" className="block rounded-md px-2 py-2.5 text-[15px] font-medium text-ink">
                  Live demo
                </a>
              </li>
            )}
            <li>
              <Link href="/vendor/login" className="block rounded-md px-2 py-2.5 text-[15px] font-medium text-ink">
                Store sign in
              </Link>
            </li>
          </ul>
          <Button asChild className="mt-3 w-full">
            <Link href="/book-demo">Book a demo</Link>
          </Button>
        </nav>
      )}
    </header>
  );
}
