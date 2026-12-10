"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  BadgePercent,
  BarChart3,
  Boxes,
  Building2,
  CalendarCheck,
  CreditCard,
  ExternalLink,
  FileClock,
  FolderTree,
  KeyRound,
  LayoutDashboard,
  LayoutTemplate,
  Layers,
  LifeBuoy,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Package,
  Palette,
  Receipt,
  Settings,
  ShoppingBag,
  Star,
  Sun,
  Tag,
  Truck,
  Users,
  UserCog,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/primitives";
import { Dropdown, DropdownContent, DropdownItem, DropdownLabel, DropdownSeparator, DropdownTrigger } from "@/components/ui/overlay";
import { OjaLogo } from "./brand";

type NavItem = { href: string; label: string; icon: LucideIcon; perm?: string; exact?: boolean };
type NavGroup = { label?: string; items: NavItem[] };

const ADMIN_NAV: NavGroup[] = [
  { items: [{ href: "", label: "Dashboard", icon: LayoutDashboard, exact: true }] },
  {
    label: "Platform",
    items: [
      { href: "/vendors", label: "Vendors", icon: Building2 },
      { href: "/plans", label: "Plans", icon: Layers },
      { href: "/licenses", label: "Licenses", icon: KeyRound },
      { href: "/billing", label: "Subscription payments", icon: Receipt },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/demo-requests", label: "Demo requests", icon: CalendarCheck },
      { href: "/demo-access", label: "Demo access", icon: KeyRound },
      { href: "/support", label: "Support", icon: LifeBuoy },
      { href: "/audit", label: "Audit log", icon: FileClock },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

const VENDOR_NAV: NavGroup[] = [
  { items: [{ href: "", label: "Dashboard", icon: LayoutDashboard, exact: true, perm: "dashboard.view" }] },
  {
    label: "Sales",
    items: [
      { href: "/orders", label: "Orders", icon: ShoppingBag, perm: "orders.view" },
      { href: "/customers", label: "Customers", icon: Users, perm: "customers.view" },
      { href: "/discounts", label: "Discounts", icon: BadgePercent, perm: "discounts.manage" },
    ],
  },
  {
    label: "Catalog",
    items: [
      { href: "/products", label: "Products", icon: Package, perm: "products.view" },
      { href: "/inventory", label: "Inventory", icon: Boxes, perm: "inventory.manage" },
      { href: "/catalog", label: "Categories & brands", icon: FolderTree, perm: "products.manage" },
      { href: "/reviews", label: "Reviews", icon: Star, perm: "products.view" },
    ],
  },
  {
    label: "Online store",
    items: [
      { href: "/store/templates", label: "Templates", icon: LayoutTemplate, perm: "theme.manage" },
      { href: "/store/editor", label: "Oja Studio", icon: Palette, perm: "theme.manage" },
      { href: "/delivery", label: "Delivery", icon: Truck, perm: "delivery.manage" },
      { href: "/payments", label: "Oja Pay", icon: Wallet, perm: "payments.manage" },
      { href: "/settings", label: "Store settings", icon: Settings, perm: "store.manage" },
    ],
  },
  {
    label: "Account",
    items: [
      { href: "/staff", label: "Staff & roles", icon: UserCog, perm: "staff.manage" },
      { href: "/billing", label: "Plan & billing", icon: CreditCard, perm: "billing.manage" },
      { href: "/reports", label: "Reports", icon: BarChart3, perm: "dashboard.view" },
      { href: "/support", label: "Help & support", icon: LifeBuoy },
    ],
  },
];

export type ShellUser = { name: string; email: string; subtitle?: string };

export function AppShell({
  area,
  base,
  user,
  permissions,
  storeUrl,
  signOut,
  banner,
  navAllow,
  children,
}: {
  /** restrict navigation to these hrefs (relative to base), e.g. for the demo */
  navAllow?: string[];
  area: "admin" | "vendor";
  base: string;
  user: ShellUser;
  permissions?: string[];
  storeUrl?: string | null;
  signOut: () => Promise<void>;
  banner?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  React.useEffect(() => setOpen(false), [pathname]);

  const groups = (area === "admin" ? ADMIN_NAV : VENDOR_NAV)
    .map((g) => ({ ...g, items: g.items.filter((i) => (!i.perm || !permissions || permissions.includes(i.perm)) && (!navAllow || navAllow.includes(i.href))) }))
    .filter((g) => g.items.length);

  const nav = (
    <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 pb-6 scrollbar-thin" aria-label="Main">
      {groups.map((g, gi) => (
        <div key={gi} className="flex flex-col gap-0.5">
          {g.label && <div className="eyebrow px-2.5 pb-1.5 text-faint">{g.label}</div>}
          {g.items.map((item) => {
            const href = base + item.href;
            const active = item.exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={item.href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13.5px] font-medium transition-colors",
                  active ? "bg-brand-soft text-brand" : "text-ink-2 hover:bg-surface-2 hover:text-ink",
                )}
              >
                <item.icon className={cn("size-4 shrink-0", active ? "text-brand" : "text-muted group-hover:text-ink-2")} aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-dvh bg-canvas">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-14 items-center px-5">
          <Link href={base || "/"}>
            <OjaLogo suffix={area === "admin" ? "HQ" : undefined} />
          </Link>
        </div>
        {nav}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button className="absolute inset-0 bg-ink/40" aria-label="Close navigation" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-surface shadow-lg animate-slide-in-left">
            <div className="flex h-14 items-center justify-between px-5">
              <OjaLogo suffix={area === "admin" ? "HQ" : undefined} />
              <button onClick={() => setOpen(false)} className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2" aria-label="Close navigation">
                <X className="size-4" />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface/85 px-4 backdrop-blur sm:px-6">
          <button onClick={() => setOpen(true)} className="grid size-9 place-items-center rounded-md text-ink-2 hover:bg-surface-2 lg:hidden" aria-label="Open navigation">
            <Menu className="size-5" />
          </button>
          <div className="min-w-0 flex-1 truncate text-sm font-medium text-ink-2">{user.subtitle}</div>
          {storeUrl && (
            <a
              href={storeUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-[13px] font-medium text-ink-2 hover:bg-surface-2 sm:inline-flex"
            >
              View store <ExternalLink className="size-3.5" />
            </a>
          )}
          <ThemeToggle />
          <Dropdown>
            <DropdownTrigger className="flex items-center gap-2 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-brand/30" aria-label="Account menu">
              <Avatar name={user.name} size={30} />
            </DropdownTrigger>
            <DropdownContent>
              <DropdownLabel>
                <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
                <span className="block truncate font-normal">{user.email}</span>
              </DropdownLabel>
              <DropdownSeparator />
              {area === "vendor" && storeUrl && (
                <DropdownItem asChild>
                  <a href={storeUrl} target="_blank" rel="noreferrer">
                    <Tag /> View storefront
                  </a>
                </DropdownItem>
              )}
              <DropdownItem
                danger
                onSelect={async () => {
                  await signOut();
                }}
              >
                <LogOut /> Sign out
              </DropdownItem>
            </DropdownContent>
          </Dropdown>
        </header>
        {banner}
        <main className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const Icon = !mounted ? Monitor : theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  return (
    <Dropdown>
      <DropdownTrigger className={cn("grid size-9 place-items-center rounded-md text-ink-2 outline-none hover:bg-surface-2 focus-visible:ring-3 focus-visible:ring-brand/30", className)} aria-label="Color theme">
        <Icon className="size-[18px]" />
      </DropdownTrigger>
      <DropdownContent className="min-w-[140px]">
        <DropdownItem onSelect={() => setTheme("light")}>
          <Sun /> Light
        </DropdownItem>
        <DropdownItem onSelect={() => setTheme("dark")}>
          <Moon /> Dark
        </DropdownItem>
        <DropdownItem onSelect={() => setTheme("system")}>
          <Monitor /> System
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}
