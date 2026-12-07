"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/primitives";
import { Field, Input, MoneyInput, Select, Switch } from "@/components/ui/form";
import { useAction } from "@/components/app/use-action";
import { demoUpdateProductAction } from "../../actions";

type V = { id: string; title: string; priceMinor: number; onHand: number; reserved: number };

export function DemoProductEditor({ id, status, isFeatured, variants }: { id: string; status: "ACTIVE" | "DRAFT" | "ARCHIVED"; isFeatured: boolean; variants: V[] }) {
  const [st, setSt] = React.useState(status);
  const [feat, setFeat] = React.useState(isFeatured);
  const [vs, setVs] = React.useState(variants);
  const { run, pending } = useAction(demoUpdateProductAction);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <Card>
        <CardHeader title="Price & stock" description="Stock can't go below units held for unpaid orders." />
        <CardBody className="flex flex-col gap-3">
          {vs.map((v, i) => (
            <div key={v.id} className="grid items-end gap-3 sm:grid-cols-[100px_1fr_140px]">
              <div className="pb-2 text-sm font-medium text-ink">{v.title === "Default" ? "Item" : `Size ${v.title}`}</div>
              <Field label="Price" htmlFor={`p-${v.id}`}>
                <MoneyInput id={`p-${v.id}`} value={v.priceMinor} onChange={(m) => setVs(vs.map((x, j) => (j === i ? { ...x, priceMinor: m ?? 0 } : x)))} />
              </Field>
              <Field label="On hand" htmlFor={`s-${v.id}`} hint={v.reserved ? `${v.reserved} reserved` : undefined}>
                <Input id={`s-${v.id}`} type="number" min={v.reserved} value={v.onHand} onChange={(e) => setVs(vs.map((x, j) => (j === i ? { ...x, onHand: Math.max(0, Math.floor(Number(e.target.value) || 0)) } : x)))} />
              </Field>
            </div>
          ))}
        </CardBody>
      </Card>
      <Card className="h-fit">
        <CardHeader title="Visibility" />
        <CardBody className="flex flex-col gap-4">
          <Field label="Status" htmlFor="st">
            <Select id="st" value={st} onChange={(e) => setSt(e.target.value as typeof st)}>
              <option value="ACTIVE">Active: visible in store</option>
              <option value="DRAFT">Draft: hidden</option>
              <option value="ARCHIVED">Archived</option>
            </Select>
          </Field>
          <label className="flex items-center justify-between text-sm text-ink">
            Featured on home page <Switch checked={feat} onCheckedChange={setFeat} />
          </label>
          <Button loading={pending} onClick={() => run(id, { status: st, isFeatured: feat, variants: vs.map((v) => ({ id: v.id, priceMinor: v.priceMinor, onHand: v.onHand })) })}>
            Save changes
          </Button>
        </CardBody>
      </Card>
    </div>
  );
}
