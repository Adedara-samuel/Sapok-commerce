import { notFound } from "next/navigation";
import { Paras } from "@/components/storefront/sections";
import { demoStore } from "../../context";

const TITLES: Record<string, string> = { about: "About us", shipping: "Delivery policy", returns: "Returns & refunds", faq: "Frequently asked questions" };

export default async function DemoPolicyPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const { ctx } = await demoStore(`/pages/${kind}`);
  if (!TITLES[kind]) notFound();
  const p = ctx.store.policies;
  if (kind === "faq")
    return (
      <div className="mx-auto max-w-3xl px-4 py-14">
        <h1 className="sf-h mb-8 text-4xl">{TITLES.faq}</h1>
        {p.faq?.map((f, i) => (
          <details key={i} className="border-b py-5" style={{ borderColor: "var(--s-border)" }}>
            <summary className="cursor-pointer list-none font-semibold">{f.q}</summary>
            <Paras text={f.a} className="sf-muted mt-3" />
          </details>
        ))}
      </div>
    );
  const body = p[kind as "about" | "shipping" | "returns"];
  if (!body) notFound();
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="sf-h mb-8 text-4xl">{TITLES[kind]}</h1>
      <Paras text={body} className="leading-relaxed" />
    </div>
  );
}
