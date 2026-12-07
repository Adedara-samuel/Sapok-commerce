import type { CSSProperties } from "react";
import type { ThemeConfig } from "@/lib/themes/schema";

const RADIUS: Record<ThemeConfig["radius"], { card: string; btn: string; input: string }> = {
  none: { card: "0px", btn: "0px", input: "0px" },
  sm: { card: "4px", btn: "4px", input: "4px" },
  md: { card: "10px", btn: "8px", input: "8px" },
  lg: { card: "16px", btn: "12px", input: "10px" },
  full: { card: "20px", btn: "999px", input: "999px" },
};

/** CSS variables for the storefront wrapper. Values are schema-validated hex colours and enums only. */
export function themeVars(t: ThemeConfig, fonts: { headingFamily: string; bodyFamily: string }): CSSProperties {
  const r = RADIUS[t.radius];
  return {
    "--s-primary": t.colors.primary,
    "--s-primary-text": t.colors.primaryText,
    "--s-accent": t.colors.accent,
    "--s-bg": t.colors.background,
    "--s-surface": t.colors.surface,
    "--s-text": t.colors.text,
    "--s-muted": t.colors.muted,
    "--s-border": t.colors.border,
    "--s-radius": r.card,
    "--s-radius-btn": r.btn,
    "--s-radius-input": r.input,
    "--s-heading": fonts.headingFamily,
    "--s-body": fonts.bodyFamily,
    "--s-h-weight": t.headingStyle.weight,
    "--s-h-tracking": t.headingStyle.tracking === "tight" ? "-0.02em" : t.headingStyle.tracking === "wide" ? "0.08em" : "0",
    "--s-h-transform": t.headingStyle.uppercase ? "uppercase" : "none",
  } as CSSProperties;
}

const HEX = /^#[0-9a-fA-F]{6}$/;

/**
 * Root-level CSS for a storefront page: store colours plus the design-system
 * tokens remapped to them, so portalled UI (dropdowns, dialogs, toasts) matches
 * the store and the dashboard's dark mode never leaks into a storefront.
 * Only schema-validated #rrggbb values are emitted.
 */
export function themeRootCss(t: ThemeConfig) {
  const c = t.colors;
  for (const v of Object.values(c)) if (!HEX.test(v)) return "";
  return `:root,:root.dark{color-scheme:light;--s-primary:${c.primary};--s-primary-text:${c.primaryText};--s-accent:${c.accent};--s-bg:${c.background};--s-surface:${c.surface};--s-text:${c.text};--s-muted:${c.muted};--s-border:${c.border};--canvas:${c.background};--surface:${c.surface};--surface-2:color-mix(in oklab,${c.text} 5%,${c.surface});--surface-3:color-mix(in oklab,${c.text} 9%,${c.surface});--ink:${c.text};--ink-2:color-mix(in oklab,${c.text} 82%,${c.surface});--muted:${c.muted};--faint:color-mix(in oklab,${c.muted} 70%,${c.surface});--line:${c.border};--line-strong:color-mix(in oklab,${c.text} 22%,${c.border});--brand:${c.primary};--brand-hover:${c.primary};--brand-ink:${c.primaryText};--brand-soft:color-mix(in oklab,${c.primary} 12%,${c.surface});}body{background:${c.background};}`;
}

/** Storefront link builder: prefixes the base path and keeps draft-preview mode while navigating. */
export function sfHref(basePath: string, path: string, isDraft?: boolean) {
  const p = path.startsWith("/") ? path : `/${path}`;
  const url = `${basePath}${p === "/" && basePath ? "" : p}` || "/";
  if (!isDraft) return url;
  return `${url}${url.includes("?") ? "&" : "?"}preview=draft`;
}
