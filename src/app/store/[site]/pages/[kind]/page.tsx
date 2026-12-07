import { notFound } from "next/navigation";
import { openStore } from "@/server/storefront/page-helpers";
import { Paras } from "@/components/storefront/sections";

const TITLES = { about: "About us", shipping: "Delivery policy", returns: "Returns & refunds", privacy: "Privacy policy", terms: "Terms of sale", faq: "Frequently asked questions" } as const;
type Kind = keyof typeof TITLES;

export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  return { title: TITLES[kind as Kind] ?? "Page" };
}

export default async function PolicyPage({ params }: { params: Promise<{ site: string; kind: string }> }) {
  const { site, kind } = await params;
  if (!(kind in TITLES)) notFound();
  const { ctx } = await openStore(site);
  const p = ctx.store.policies;
  if (kind === "faq") {
    if (!p.faq?.length) notFound();
    return (
      <div className="mx-auto max-w-3xl px-4 py-14">
        <h1 className="sf-h mb-8 text-4xl">{TITLES.faq}</h1>
        <div className="divide-y border-y sf-border" style={{ borderColor: "var(--s-border)" }}>
          {p.faq.map((f, i) => (
            <details key={i} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {f.q}
                <span className="sf-muted text-xl leading-none transition-transform group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <Paras text={f.a} className="sf-muted mt-3 leading-relaxed" />
            </details>
          ))}
        </div>
      </div>
    );
  }
  const body = p[kind as Exclude<Kind, "faq">];
  if (!body?.trim()) notFound();
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="sf-h mb-8 text-4xl">{TITLES[kind as Kind]}</h1>
      <Paras text={body} className="leading-relaxed" />
    </div>
  );
}
