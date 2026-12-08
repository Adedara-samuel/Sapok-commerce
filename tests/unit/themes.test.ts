import { describe, expect, it } from "vitest";
import { heroSection, newSection, SECTION_LABEL, themeConfigSchema, type SectionType } from "@/lib/themes/schema";
import { getTemplate, TEMPLATES, templateForCategory } from "@/lib/themes/templates";

const hero = (over: Record<string, unknown>) => heroSection.safeParse({ id: "h", type: "hero", variant: "split", heading: "Hi", ...over });

describe("theme schema safety", () => {
  it.each(["javascript:alert(1)", "https://evil.example/phish", "//evil.example", "data:text/html,x", "/shop\"><script>"])(
    "rejects the link %s",
    (href) => {
      expect(hero({ ctaHref: href }).success).toBe(false);
    },
  );

  it("accepts store paths", () => {
    expect(hero({ ctaHref: "/shop?category=men&sort=new" }).success).toBe(true);
  });

  it.each(["http://images.example/x.jpg", "javascript:alert(1)", "data:image/png;base64,AAAA"])("rejects the image %s", (url) => {
    expect(hero({ imageUrl: url }).success).toBe(false);
  });

  it("rejects colours that are not 6-digit hex (no CSS injection)", () => {
    const t = structuredClone(TEMPLATES[0].config);
    t.colors.primary = "red;background:url(x)" as `#${string}`;
    expect(themeConfigSchema.safeParse(t).success).toBe(false);
  });

  it("rejects unknown section types and HTML-bearing fields", () => {
    const t = structuredClone(TEMPLATES[0].config) as unknown as { sections: unknown[] };
    t.sections.push({ id: "x", type: "custom-html", html: "<script>alert(1)</script>" });
    expect(themeConfigSchema.safeParse(t).success).toBe(false);
  });

  it("builds a valid default for every section type", () => {
    for (const type of Object.keys(SECTION_LABEL) as SectionType[]) expect(newSection(type).type).toBe(type);
  });
});

describe("templates", () => {
  it("ships more than 15 templates in both modern and classic styles", () => {
    expect(TEMPLATES.length).toBeGreaterThan(15);
    expect(TEMPLATES.some((t) => t.style === "modern")).toBe(true);
    expect(TEMPLATES.some((t) => t.style === "classic")).toBe(true);
  });

  it("has unique keys and configs that pass the schema", () => {
    expect(new Set(TEMPLATES.map((t) => t.key)).size).toBe(TEMPLATES.length);
    for (const t of TEMPLATES) expect(themeConfigSchema.safeParse(t.config).success, t.key).toBe(true);
  });

  it("uses only https image URLs", () => {
    for (const t of TEMPLATES) {
      const urls = JSON.stringify(t.config).match(/"(?:imageUrl|url)":"([^"]*)"/g) ?? [];
      for (const u of urls) expect(u, t.key).toMatch(/:""|:"https:\/\//);
    }
  });

  it("maps categories to real templates and falls back safely", () => {
    expect(getTemplate(templateForCategory("Fashion & Clothing")).key).toBe("atelier");
    expect(getTemplate("does-not-exist").key).toBe("commons");
  });
});
