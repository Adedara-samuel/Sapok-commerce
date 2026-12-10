import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Card, CardBody, CardHeader, Notice, PageHeader } from "@/components/ui/primitives";
import { OnlineToggle, PoliciesForm, StoreSettingsForm, type PoliciesDraft, type StoreSettingsDraft } from "./forms";
import { WhatsappCard, type WaLogRow } from "./whatsapp-card";

export type SettingsData = {
  general: StoreSettingsDraft;
  policies: PoliciesDraft;
  isOnline: boolean;
  offlineMessage: string;
  whatsapp: { comingSoon: boolean; enabled: boolean; planIncludes: boolean; platformReady: boolean; log: WaLogRow[] };
  storeUrl: string | null;
  redirects: string[];
};

export function SettingsView({ base, tab, data, editable, canBill }: { base: string; tab?: string; data: SettingsData; editable: boolean; canBill: boolean }) {
  const active = tab === "policies" ? "policies" : "general";
  return (
    <>
      <PageHeader title="Store settings" description="Details customers see on your storefront." />
      <nav className="mb-6 flex gap-1 border-b border-line" aria-label="Settings sections">
        {[
          ["general", "General"],
          ["policies", "Policies & FAQ"],
        ].map(([k, label]) => (
          <Link key={k} href={k === "general" ? `${base}/settings` : `${base}/settings?tab=policies`} aria-current={active === k ? "page" : undefined} className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${active === k ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"}`}>
            {label}
          </Link>
        ))}
      </nav>
      {!editable && <Notice tone="warning" className="mb-6">Your subscription isn&apos;t active, so settings are read-only.</Notice>}
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <fieldset disabled={!editable} className="min-w-0">
          {active === "general" ? <StoreSettingsForm initial={data.general} /> : <PoliciesForm initial={data.policies} />}
        </fieldset>
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Availability" />
            <CardBody>{editable ? <OnlineToggle isOnline={data.isOnline} message={data.offlineMessage} /> : <p className="text-sm text-muted">{data.isOnline ? "Online" : "Offline"}</p>}</CardBody>
          </Card>
          <WhatsappCard {...data.whatsapp} canEdit={editable} canBill={canBill} />
          <Card>
            <CardHeader title="Store address" />
            <CardBody className="flex flex-col gap-2 text-sm">
              {data.storeUrl && (
                <a href={data.storeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 break-all font-mono text-brand hover:underline">
                  {data.storeUrl.replace(/^https?:\/\//, "")} <ExternalLink className="size-3.5 shrink-0" />
                </a>
              )}
              {data.redirects.length > 0 && <p className="text-xs text-muted">Old addresses redirect here: {data.redirects.join(", ")}</p>}
              <p className="text-xs text-muted">To change your store address, contact SAPOK support. Your old address will keep redirecting to the new one.</p>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
