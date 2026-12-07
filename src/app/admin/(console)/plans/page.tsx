import { Layers } from "lucide-react";
import { requirePlatformUser } from "@/server/auth/platform";
import { listPlans } from "@/server/billing/plans";
import { effectivePrice } from "@/server/billing/subscriptions";
import { ENTITLEMENTS, formatLimit, resolveEntitlements } from "@/lib/entitlements";
import { INTERVAL_SHORT } from "@/lib/licensing";
import { formatMoney } from "@/lib/money";
import { formatDate, pluralize } from "@/lib/utils";
import { Badge, Card, CardBody, EmptyState, PageHeader } from "@/components/ui/primitives";
import { PlanActiveSwitch, PlanEditor } from "./editor";
import { emptyPlan, type PlanDraft } from "./plan-draft";

export const metadata = { title: "Plans" };

export default async function PlansPage() {
  await requirePlatformUser(["SUPER_ADMIN", "FINANCE"]);
  const plans = await listPlans();

  return (
    <>
      <PageHeader title="Subscription plans" description="Plans control what each store can do. Code checks entitlements, never plan names, so you can rename or reprice freely." actions={<PlanEditor plan={emptyPlan()} trigger="create" />} />
      {plans.length === 0 ? (
        <Card>
          <EmptyState icon={Layers} title="No plans yet" description="Run the database seed to create Starter, Business and Enterprise, or create your own." action={<PlanEditor plan={emptyPlan()} trigger="create" />} />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {plans.map((p) => {
            const ent = resolveEntitlements(p.entitlements);
            const draft: PlanDraft = {
              id: p.id,
              code: p.code,
              name: p.name,
              description: p.description ?? "",
              isActive: p.isActive,
              isCustom: p.isCustom,
              sortOrder: p.sortOrder,
              currency: p.currency,
              trialDays: p.trialDays,
              setupFeeMinor: p.setupFeeMinor,
              prices: p.prices.filter((x) => x.isActive).map((x) => ({ interval: x.interval, amountMinor: x.amountMinor, promoAmountMinor: x.promoAmountMinor, promoEndsAt: x.promoEndsAt?.toISOString() ?? null, isActive: x.isActive })),
              entitlements: ENTITLEMENTS.map((d) => ({ key: d.key, enabled: ent[d.key].enabled, limit: ent[d.key].limit })),
            };
            if (draft.prices.length === 0) draft.prices = emptyPlan().prices;
            return (
              <Card key={p.id} className={p.isActive ? undefined : "opacity-75"}>
                <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-lg font-semibold text-ink">{p.name}</h2>
                      {p.isCustom && <Badge tone="progress">Custom</Badge>}
                      {!p.isActive && <Badge>Hidden</Badge>}
                    </div>
                    <div className="font-mono text-xs text-muted">{p.code}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <PlanEditor plan={draft} trigger="edit" />
                    <PlanActiveSwitch id={p.id} isActive={p.isActive} name={p.name} />
                  </div>
                </div>
                <CardBody className="flex flex-col gap-4">
                  {p.description && <p className="text-sm text-muted">{p.description}</p>}
                  <ul className="flex flex-col gap-1.5">
                    {p.prices
                      .filter((x) => x.isActive)
                      .map((x) => {
                        const eff = effectivePrice(x);
                        return (
                          <li key={x.id} className="flex items-baseline justify-between text-sm">
                            <span className="tabular font-display text-lg font-semibold text-ink">
                              {formatMoney(eff, p.currency)}
                              <span className="text-sm font-normal text-muted">{INTERVAL_SHORT[x.interval]}</span>
                            </span>
                            {eff !== x.amountMinor && (
                              <span className="text-xs text-muted">
                                <s>{formatMoney(x.amountMinor, p.currency)}</s>
                                {x.promoEndsAt ? ` until ${formatDate(x.promoEndsAt)}` : ""}
                              </span>
                            )}
                          </li>
                        );
                      })}
                  </ul>
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    <Badge tone="info">{p.trialDays ? `${p.trialDays}-day trial` : "No trial"}</Badge>
                    {p.setupFeeMinor > 0 && <Badge>Setup {formatMoney(p.setupFeeMinor, p.currency)}</Badge>}
                    <Badge tone="brand">{pluralize(p.liveStores, "live store")}</Badge>
                  </div>
                  <ul className="flex flex-col gap-1.5 border-t border-line pt-4 text-[13px]">
                    {ENTITLEMENTS.map((d) => (
                      <li key={d.key} className="flex justify-between gap-3">
                        <span className="text-ink-2">{d.label}</span>
                        <span className={ent[d.key].enabled ? "font-medium text-ink" : "text-faint"}>{d.kind === "limit" ? formatLimit(ent[d.key]) : ent[d.key].enabled ? "Included" : "—"}</span>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
