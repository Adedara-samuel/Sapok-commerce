"use client";

import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { ImageUploader } from "@/components/app/image-uploader";
import { useAction } from "@/components/app/use-action";
import { useVendorActions } from "@/components/app/vendor-kit";

/** Used as a Radix trigger child (asChild): it must pass the injected props (onClick, ref, aria-*) to the button. */
function Trigger({ edit, label, ...props }: { edit: boolean; label: string } & React.ComponentProps<typeof Button>) {
  return edit ? (
    <Button variant="ghost" size="icon" aria-label={`Edit ${label}`} {...props}>
      <Pencil />
    </Button>
  ) : (
    <Button {...props}>
      <Plus /> Add {label}
    </Button>
  );
}

export type CategoryRow = { id: string; name: string; parentId: string | null; description: string | null; imageUrl: string | null; sortOrder: number; isActive: boolean };

export function CategoryDialog({ category, all }: { category?: CategoryRow; all: { id: string; name: string }[] }) {
  const { saveCategoryAction, signUploadAction } = useVendorActions();
  const [open, setOpen] = React.useState(false);
  const init = () => ({ name: category?.name ?? "", parentId: category?.parentId ?? "", description: category?.description ?? "", imageUrl: category?.imageUrl ?? "", sortOrder: category?.sortOrder ?? 0, isActive: category?.isActive ?? true });
  const [f, setF] = React.useState(init);
  const { run, pending, fields } = useAction(saveCategoryAction, { onSuccess: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setF(init()); }}>
      <DialogTrigger asChild>
        <Trigger edit={!!category} label="category" />
      </DialogTrigger>
      <DialogContent
        title={category ? "Edit category" : "New category"}
        footer={
          <>
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button loading={pending} onClick={() => run(category?.id ?? null, { ...f, parentId: f.parentId || null })}>Save</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Name" htmlFor="c-name" required error={fields.name}>
            <Input id="c-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} autoFocus />
          </Field>
          <Field label="Parent category" htmlFor="c-parent" hint="Optional. Nest this category under another." error={fields.parentId}>
            <Select id="c-parent" value={f.parentId} onChange={(e) => setF({ ...f, parentId: e.target.value })}>
              <option value="">None (top level)</option>
              {all.filter((c) => c.id !== category?.id).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Description" htmlFor="c-desc">
            <Textarea id="c-desc" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={500} className="min-h-[64px]" />
          </Field>
          <Field label="Image" hint="Shown on category tiles in your store.">
            <ImageUploader single value={f.imageUrl ? [{ url: f.imageUrl }] : []} onChange={(v) => setF({ ...f, imageUrl: v[0]?.url ?? "" })} sign={() => signUploadAction("store")} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Display order" htmlFor="c-sort" hint="Lower numbers first">
              <Input id="c-sort" type="number" min={0} value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: Math.max(0, Number(e.target.value) || 0) })} />
            </Field>
            <label className="flex items-center gap-2.5 self-end pb-2 text-sm text-ink">
              <Switch checked={f.isActive} onCheckedChange={(v) => setF({ ...f, isActive: v })} /> Visible in store
            </label>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function BrandDialog({ brand }: { brand?: { id: string; name: string; logoUrl: string | null } }) {
  const { saveBrandAction, signUploadAction } = useVendorActions();
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState(brand?.name ?? "");
  const [logoUrl, setLogoUrl] = React.useState(brand?.logoUrl ?? "");
  const { run, pending, fields } = useAction(saveBrandAction, { onSuccess: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setName(brand?.name ?? ""); setLogoUrl(brand?.logoUrl ?? ""); } }}>
      <DialogTrigger asChild>
        <Trigger edit={!!brand} label="brand" />
      </DialogTrigger>
      <DialogContent
        size="sm"
        title={brand ? "Edit brand" : "New brand"}
        footer={
          <>
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button loading={pending} onClick={() => run(brand?.id ?? null, { name, logoUrl })}>Save</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Name" htmlFor="b-name" required error={fields.name}>
            <Input id="b-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus />
          </Field>
          <Field label="Logo">
            <ImageUploader single value={logoUrl ? [{ url: logoUrl }] : []} onChange={(v) => setLogoUrl(v[0]?.url ?? "")} sign={() => signUploadAction("store")} />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CollectionDialog({ collection }: { collection?: { id: string; name: string; description: string | null; imageUrl: string | null; isActive: boolean } }) {
  const { saveCollectionAction, signUploadAction } = useVendorActions();
  const [open, setOpen] = React.useState(false);
  const init = () => ({ name: collection?.name ?? "", description: collection?.description ?? "", imageUrl: collection?.imageUrl ?? "", isActive: collection?.isActive ?? true });
  const [f, setF] = React.useState(init);
  const { run, pending, fields } = useAction(saveCollectionAction, { onSuccess: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setF(init()); }}>
      <DialogTrigger asChild>
        <Trigger edit={!!collection} label="collection" />
      </DialogTrigger>
      <DialogContent
        title={collection ? "Edit collection" : "New collection"}
        description="Group products for campaigns like “New arrivals” or “Eid sale”. Add products to a collection from the product page."
        footer={
          <>
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button loading={pending} onClick={() => run(collection?.id ?? null, f)}>Save</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Name" htmlFor="col-name" required error={fields.name}>
            <Input id="col-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} autoFocus />
          </Field>
          <Field label="Description" htmlFor="col-desc">
            <Textarea id="col-desc" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={500} className="min-h-[64px]" />
          </Field>
          <Field label="Banner image">
            <ImageUploader single value={f.imageUrl ? [{ url: f.imageUrl }] : []} onChange={(v) => setF({ ...f, imageUrl: v[0]?.url ?? "" })} sign={() => signUploadAction("store")} />
          </Field>
          <label className="flex items-center gap-2.5 text-sm text-ink">
            <Switch checked={f.isActive} onCheckedChange={(v) => setF({ ...f, isActive: v })} /> Visible in store
          </label>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteButton({ kind, id, name, count }: { kind: "category" | "brand" | "collection"; id: string; name: string; count: number }) {
  const { deleteCategoryAction, deleteBrandAction, deleteCollectionAction } = useVendorActions();
  const action = kind === "category" ? deleteCategoryAction : kind === "brand" ? deleteBrandAction : deleteCollectionAction;
  const { run } = useAction(action);
  return (
    <ConfirmDialog
      trigger={
        <Button variant="danger-ghost" size="icon" aria-label={`Delete ${name}`}>
          <Trash2 />
        </Button>
      }
      title={`Delete ${name}?`}
      description={
        count > 0
          ? `${count} product${count === 1 ? "" : "s"} use this ${kind}. They stay in your store but will no longer be ${kind === "collection" ? "in this collection" : `linked to this ${kind}`}.`
          : `This ${kind} has no products.`
      }
      confirmLabel="Delete"
      onConfirm={async () => {
        await run(id);
      }}
    />
  );
}
