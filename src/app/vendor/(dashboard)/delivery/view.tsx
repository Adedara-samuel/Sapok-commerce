import { Bike, MapPinned, Truck } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { Badge, Card, CardHeader, EmptyState, Notice, PageHeader } from "@/components/ui/primitives";
import { DeleteDelivery, MethodDialog, RiderDialog, ZoneDialog, type MethodDraft, type RiderDraft, type ZoneDraft } from "./editors";

export type DeliveryData = {
  zones: (Omit<ZoneDraft, "id"> & { id: string })[];
  methods: { id: string; name: string; type: "DELIVERY" | "PICKUP"; description: string | null; surchargeMinor: number; pickupAddress: string | null; instructions: string | null; isActive: boolean; sortOrder: number }[];
  riders: { id: string; name: string; phone: string; vehicle: string | null; isActive: boolean }[];
};

export function DeliveryView({ data: { zones, methods, riders }, currency: cur, canEdit }: { data: DeliveryData; currency: string; canEdit: boolean }) {
  const newZone: ZoneDraft = { id: null, name: "", states: [], cities: [], feeMinor: 0, freeOverMinor: null, etaMinDays: 1, etaMaxDays: 3, isActive: true };
  const newMethod: MethodDraft = { id: null, name: "", type: "DELIVERY", description: "", surchargeMinor: 0, pickupAddress: "", instructions: "", isActive: true, sortOrder: methods.length };
  const newRider: RiderDraft = { id: null, name: "", phone: "", vehicle: "", isActive: true };
  const hasDeliveryMethod = methods.some((m) => m.type === "DELIVERY" && m.isActive);

  return (
    <>
      <PageHeader title="Oja Dispatch" description="Delivery zones, fees and riders: where you deliver, what it costs and who takes it there." />
      {hasDeliveryMethod && zones.filter((z) => z.isActive).length === 0 && (
        <Notice tone="warning" title="Add a delivery zone" className="mb-6">
          Customers can&apos;t choose home delivery until at least one zone covers their state. Pickup still works.
        </Notice>
      )}
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader title="Delivery zones" description="Fees by state and city" actions={canEdit ? <ZoneDialog zone={newZone} currency={cur} /> : undefined} />
          {zones.length === 0 ? (
            <EmptyState icon={MapPinned} title="No delivery zones" description="Create zones like “Lagos Mainland” or “Nationwide” with their own fees." />
          ) : (
            <ul className="divide-y divide-line">
              {zones.map((z) => (
                <li key={z.id} className="flex items-center gap-4 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-medium text-ink">
                      {z.name}
                      {!z.isActive && <Badge>Inactive</Badge>}
                    </div>
                    <div className="truncate text-xs text-muted">
                      {z.states.includes("*") ? "Nationwide" : z.states.join(", ")}
                      {z.cities.length ? ` · ${z.cities.join(", ")}` : ""}
                    </div>
                  </div>
                  <div className="text-right text-sm">
                    <div className="tabular font-medium text-ink">{z.feeMinor ? formatMoney(z.feeMinor, cur) : "Free"}</div>
                    <div className="text-xs text-muted">
                      {z.etaMinDays}–{z.etaMaxDays} days{z.freeOverMinor ? ` · free over ${formatMoney(z.freeOverMinor, cur)}` : ""}
                    </div>
                  </div>
                  {canEdit && (
                    <div className="flex">
                      <ZoneDialog zone={{ id: z.id, name: z.name, states: z.states, cities: z.cities, feeMinor: z.feeMinor, freeOverMinor: z.freeOverMinor, etaMinDays: z.etaMinDays, etaMaxDays: z.etaMaxDays, isActive: z.isActive }} currency={cur} />
                      <DeleteDelivery kind="zone" id={z.id} name={z.name} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Delivery methods" description="What customers choose at checkout" actions={canEdit ? <MethodDialog method={newMethod} currency={cur} /> : undefined} />
          {methods.length === 0 ? (
            <EmptyState icon={Truck} title="No delivery methods" description="Add home delivery, express or store pickup." />
          ) : (
            <ul className="divide-y divide-line">
              {methods.map((m) => (
                <li key={m.id} className="flex items-center gap-4 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-medium text-ink">
                      {m.name}
                      <Badge tone={m.type === "PICKUP" ? "info" : "neutral"}>{m.type === "PICKUP" ? "Pickup" : "Delivery"}</Badge>
                      {!m.isActive && <Badge>Hidden</Badge>}
                    </div>
                    <div className="truncate text-xs text-muted">{m.type === "PICKUP" ? m.pickupAddress ?? "No pickup address set" : m.description ?? ""}</div>
                  </div>
                  {m.surchargeMinor > 0 && <span className="tabular text-sm text-ink">+{formatMoney(m.surchargeMinor, cur)}</span>}
                  {canEdit && (
                    <div className="flex">
                      <MethodDialog
                        method={{ id: m.id, name: m.name, type: m.type, description: m.description ?? "", surchargeMinor: m.surchargeMinor, pickupAddress: m.pickupAddress ?? "", instructions: m.instructions ?? "", isActive: m.isActive, sortOrder: m.sortOrder }}
                        currency={cur}
                      />
                      <DeleteDelivery kind="method" id={m.id} name={m.name} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Riders" description="Your own delivery team. Assign them when dispatching orders." actions={canEdit ? <RiderDialog rider={newRider} /> : undefined} />
          {riders.length === 0 ? (
            <EmptyState icon={Bike} title="No riders yet" description="Add riders to assign them to orders and share their contact with customers." />
          ) : (
            <ul className="divide-y divide-line">
              {riders.map((r) => (
                <li key={r.id} className="flex items-center gap-4 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-medium text-ink">
                      {r.name}
                      {!r.isActive && <Badge>Unavailable</Badge>}
                    </div>
                    <div className="text-xs text-muted">
                      {r.phone}
                      {r.vehicle ? ` · ${r.vehicle}` : ""}
                    </div>
                  </div>
                  {canEdit && <RiderDialog rider={{ id: r.id, name: r.name, phone: r.phone, vehicle: r.vehicle ?? "", isActive: r.isActive }} />}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
