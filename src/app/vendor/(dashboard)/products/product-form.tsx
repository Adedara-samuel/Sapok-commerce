"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardBody, CardHeader, Notice } from "@/components/ui/primitives";
import { Checkbox, Field, Input, MoneyInput, Select, Switch, Textarea } from "@/components/ui/form";
import { ImageUploader, type UploadedImage } from "@/components/app/image-uploader";
import { useAction } from "@/components/app/use-action";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { saveProductAction, signUploadAction } from "../../actions";

export type VariantDraft = {
  id?: string;
  title: string;
  optionValues: Record<string, string>;
  sku: string;
  priceMinor: number | null;
  compareAtMinor: number | null;
  costMinor: number | null;
  trackInventory: boolean;
  allowBackorder: boolean;
  lowStockThreshold: number;
  initialStock: number;
  /** current on-hand for existing variants (read-only here) */
  onHand?: number;
};

export type ProductDraft = {
  id: string | null;
  name: string;
  slug: string;
  type: "PHYSICAL" | "DIGITAL" | "SERVICE";
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  shortDescription: string;
  description: string;
  specifications: { label: string; value: string }[];
  categoryId: string | null;
  brandId: string | null;
  tags: string[];
  isFeatured: boolean;
  options: { name: string; values: string[] }[];
  variants: VariantDraft[];
  images: UploadedImage[];
  seoTitle: string;
  seoDescription: string;
  collectionIds: string[];
};

const blankVariant = (title = "Default", optionValues: Record<string, string> = {}): VariantDraft => ({
  title,
  optionValues,
  sku: "",
  priceMinor: null,
  compareAtMinor: null,
  costMinor: null,
  trackInventory: true,
  allowBackorder: false,
  lowStockThreshold: 5,
  initialStock: 0,
});

function cartesian(options: { name: string; values: string[] }[]) {
  const usable = options.filter((o) => o.name.trim() && o.values.length);
  if (!usable.length) return [];
  let combos: Record<string, string>[] = [{}];
  for (const o of usable) combos = combos.flatMap((c) => o.values.map((v) => ({ ...c, [o.name.trim()]: v })));
  return combos;
}

function TagInput({ value, onChange, placeholder, id }: { value: string[]; onChange: (v: string[]) => void; placeholder: string; id?: string }) {
  const [text, setText] = React.useState("");
  const add = () => {
    const parts = text.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length) onChange([...new Set([...value, ...parts])]);
    setText("");
  };
  return (
    <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2 py-1.5 shadow-sm focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15">
      {value.map((t) => (
        <span key={t} className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 text-[13px] text-ink">
          {t}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="text-muted hover:text-ink">
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={add}
        placeholder={value.length ? "" : placeholder}
        className="min-w-[120px] flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-faint"
      />
    </div>
  );
}

export function ProductForm({
  initial,
  currency,
  categories,
  brands,
  collections,
  storeProductBase,
}: {
  initial: ProductDraft;
  currency: string;
  categories: { id: string; name: string }[];
  brands: { id: string; name: string }[];
  collections: { id: string; name: string }[];
  storeProductBase: string | null;
}) {
  const router = useRouter();
  const [p, setP] = React.useState(initial);
  const [dirty, setDirty] = React.useState(false);
  const { run, pending, fields } = useAction(saveProductAction, {
    onSuccess: (d) => {
      setDirty(false);
      if (!initial.id) router.replace(`/vendor/products/${d.id}`);
    },
  });
  const upd = (patch: Partial<ProductDraft>) => {
    setDirty(true);
    setP((x) => ({ ...x, ...patch }));
  };

  React.useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const hasOptions = p.options.length > 0;

  /** Rebuild variant rows from options, keeping data for combinations that still exist. */
  const setOptions = (options: ProductDraft["options"]) => {
    const combos = cartesian(options);
    if (!combos.length) {
      const keep = p.variants[0] ?? blankVariant();
      upd({ options, variants: [{ ...keep, title: "Default", optionValues: {} }] });
      return;
    }
    const variants = combos.map((ov) => {
      const title = Object.values(ov).join(" / ");
      const existing = p.variants.find((v) => v.title === title);
      const template = p.variants[0];
      return existing ?? { ...blankVariant(title, ov), priceMinor: template?.priceMinor ?? null, compareAtMinor: template?.compareAtMinor ?? null };
    });
    if (variants.length > 100) return;
    upd({ options, variants });
  };

  const setVariant = (i: number, patch: Partial<VariantDraft>) => upd({ variants: p.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)) });

  const submit = (status?: ProductDraft["status"]) => {
    const missing = p.variants.findIndex((v) => v.priceMinor == null);
    if (missing >= 0) {
      document.getElementById(`v-price-${missing}`)?.focus();
      return;
    }
    run(p.id, {
      name: p.name,
      slug: p.slug,
      type: p.type,
      status: status ?? p.status,
      shortDescription: p.shortDescription,
      description: p.description,
      specifications: p.specifications.filter((s) => s.label.trim() && s.value.trim()),
      categoryId: p.categoryId,
      brandId: p.brandId,
      tags: p.tags.map((t) => t.toLowerCase()),
      isFeatured: p.isFeatured,
      options: p.options.filter((o) => o.name.trim() && o.values.length),
      variants: p.variants.map((v) => ({
        id: v.id,
        title: v.title,
        sku: v.sku,
        optionValues: Object.keys(v.optionValues).length ? v.optionValues : undefined,
        priceMinor: v.priceMinor ?? 0,
        compareAtMinor: v.compareAtMinor,
        costMinor: v.costMinor,
        trackInventory: v.trackInventory,
        allowBackorder: v.allowBackorder,
        lowStockThreshold: v.lowStockThreshold,
        initialStock: v.id ? undefined : v.initialStock,
      })),
      images: p.images,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      collectionIds: p.collectionIds,
    });
    if (status) setP((x) => ({ ...x, status }));
  };

  const errorList = Object.entries(fields);

  return (
    <form
      className="grid gap-6 lg:grid-cols-[1fr_320px]"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex min-w-0 flex-col gap-6">
        {errorList.length > 0 && (
          <Notice tone="danger" title="Please fix the following">
            <ul className="list-disc pl-4">
              {errorList.map(([k, v]) => (
                <li key={k}>{v}</li>
              ))}
            </ul>
          </Notice>
        )}
        <Card>
          <CardBody className="flex flex-col gap-4">
            <Field label="Product name" htmlFor="p-name" required error={fields.name}>
              <Input id="p-name" value={p.name} onChange={(e) => upd({ name: e.target.value })} maxLength={160} autoFocus={!p.id} />
            </Field>
            <Field label="Short description" htmlFor="p-short" hint="One or two lines shown near the price.">
              <Textarea id="p-short" value={p.shortDescription} onChange={(e) => upd({ shortDescription: e.target.value })} maxLength={300} className="min-h-[64px]" />
            </Field>
            <Field label="Full description" htmlFor="p-desc" hint="Plain text. Blank lines start new paragraphs.">
              <Textarea id="p-desc" value={p.description} onChange={(e) => upd({ description: e.target.value })} maxLength={8000} className="min-h-[160px]" />
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Media" />
          <CardBody>
            <ImageUploader value={p.images} onChange={(images) => upd({ images })} sign={() => signUploadAction("products")} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title={hasOptions ? "Variants" : "Pricing & inventory"}
            description={hasOptions ? `${p.variants.length} variant${p.variants.length === 1 ? "" : "s"} from your options` : "Add options like size or colour if this product comes in variations."}
            actions={
              p.options.length < 3 ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => upd({ options: [...p.options, { name: p.options.length === 0 ? "Size" : p.options.length === 1 ? "Colour" : "", values: [] }] })}>
                  <Plus /> Add option
                </Button>
              ) : undefined
            }
          />
          <CardBody className="flex flex-col gap-5">
            {p.options.map((o, i) => (
              <div key={i} className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-[160px_1fr_auto]">
                <Field label="Option" htmlFor={`o-name-${i}`}>
                  <Input
                    id={`o-name-${i}`}
                    value={o.name}
                    onChange={(e) => {
                      const options = p.options.map((x, j) => (j === i ? { ...x, name: e.target.value } : x));
                      setOptions(options);
                    }}
                    placeholder="e.g. Size"
                  />
                </Field>
                <Field label="Values" htmlFor={`o-vals-${i}`} hint="Press Enter or comma after each value.">
                  <TagInput id={`o-vals-${i}`} value={o.values} onChange={(values) => setOptions(p.options.map((x, j) => (j === i ? { ...x, values } : x)))} placeholder="S, M, L" />
                </Field>
                <div className="flex items-end pb-0.5">
                  <Button type="button" variant="danger-ghost" size="icon" aria-label={`Remove option ${o.name || i + 1}`} onClick={() => setOptions(p.options.filter((_, j) => j !== i))}>
                    <Trash2 />
                  </Button>
                </div>
              </div>
            ))}

            {!hasOptions ? (
              <VariantFields v={p.variants[0]} i={0} currency={currency} isPhysical={p.type === "PHYSICAL"} onChange={(patch) => setVariant(0, patch)} expanded />
            ) : (
              <div className="overflow-x-auto rounded-lg border border-line scrollbar-thin">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="bg-surface-2/60">
                    <tr className="text-left text-xs text-muted">
                      <th className="px-3 py-2 font-medium">Variant</th>
                      <th className="px-3 py-2 font-medium">Price</th>
                      <th className="px-3 py-2 font-medium">Compare at</th>
                      <th className="px-3 py-2 font-medium">SKU</th>
                      <th className="px-3 py-2 font-medium">{p.id ? "Stock" : "Opening stock"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.variants.map((v, i) => (
                      <tr key={v.title} className="border-t border-line align-top">
                        <td className="px-3 py-2 font-medium text-ink">{v.title}</td>
                        <td className="w-36 px-3 py-2">
                          <MoneyInput id={`v-price-${i}`} value={v.priceMinor} onChange={(m) => setVariant(i, { priceMinor: m })} currency={currency} aria-label={`${v.title} price`} aria-invalid={v.priceMinor == null || undefined} />
                        </td>
                        <td className="w-36 px-3 py-2">
                          <MoneyInput value={v.compareAtMinor} onChange={(m) => setVariant(i, { compareAtMinor: m })} currency={currency} aria-label={`${v.title} compare-at price`} />
                        </td>
                        <td className="w-36 px-3 py-2">
                          <Input value={v.sku} onChange={(e) => setVariant(i, { sku: e.target.value })} aria-label={`${v.title} SKU`} />
                        </td>
                        <td className="w-28 px-3 py-2">
                          {v.id ? (
                            <span className="tabular inline-block pt-2 text-ink-2">{v.trackInventory ? (v.onHand ?? 0) : "—"}</span>
                          ) : (
                            <Input type="number" min={0} value={v.initialStock} onChange={(e) => setVariant(i, { initialStock: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} aria-label={`${v.title} opening stock`} disabled={p.type !== "PHYSICAL"} />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {hasOptions && p.id && (
              <p className="text-xs text-muted">
                Change stock for existing variants on the <Link href="/vendor/inventory" className="font-medium text-brand hover:underline">Inventory</Link> page so every change is recorded.
              </p>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Specifications"
            description="Shown as a table on the product page, e.g. Material: Cotton."
            actions={
              <Button type="button" variant="ghost" size="sm" onClick={() => upd({ specifications: [...p.specifications, { label: "", value: "" }] })} disabled={p.specifications.length >= 40}>
                <Plus /> Add row
              </Button>
            }
          />
          {p.specifications.length > 0 && (
            <CardBody className="flex flex-col gap-2">
              {p.specifications.map((s, i) => (
                <div key={i} className="grid grid-cols-[1fr_2fr_auto] gap-2">
                  <Input value={s.label} placeholder="Label" aria-label="Specification label" maxLength={60} onChange={(e) => upd({ specifications: p.specifications.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                  <Input value={s.value} placeholder="Value" aria-label="Specification value" maxLength={300} onChange={(e) => upd({ specifications: p.specifications.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
                  <Button type="button" variant="danger-ghost" size="icon" aria-label="Remove row" onClick={() => upd({ specifications: p.specifications.filter((_, j) => j !== i) })}>
                    <Trash2 />
                  </Button>
                </div>
              ))}
            </CardBody>
          )}
        </Card>

        <Card>
          <CardHeader title="Search engine listing" />
          <CardBody className="flex flex-col gap-4">
            <div className="rounded-lg border border-line bg-surface-2/50 p-3">
              <div className="truncate text-[13px] text-success">{storeProductBase ? `${storeProductBase}/${p.slug || "your-product"}` : "Store address pending"}</div>
              <div className="truncate text-base text-info">{p.seoTitle || p.name || "Product title"}</div>
              <div className="line-clamp-2 text-[13px] text-muted">{p.seoDescription || p.shortDescription || p.description.slice(0, 160) || "Add a description to improve how this product appears in search results."}</div>
            </div>
            <Field label="Page title" htmlFor="p-seot" hint={`${p.seoTitle.length}/70`}>
              <Input id="p-seot" value={p.seoTitle} onChange={(e) => upd({ seoTitle: e.target.value })} maxLength={70} placeholder={p.name} />
            </Field>
            <Field label="Meta description" htmlFor="p-seod" hint={`${p.seoDescription.length}/170`}>
              <Textarea id="p-seod" value={p.seoDescription} onChange={(e) => upd({ seoDescription: e.target.value })} maxLength={170} className="min-h-[64px]" />
            </Field>
            <Field label="URL handle" htmlFor="p-slug" hint="Leave empty to generate from the name.">
              <Input id="p-slug" value={p.slug} onChange={(e) => upd({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} maxLength={160} className="font-mono" />
            </Field>
          </CardBody>
        </Card>
      </div>

      <div className="flex flex-col gap-6 lg:sticky lg:top-20 lg:self-start">
        <Card>
          <CardHeader title="Status" actions={dirty ? <Badge tone="warning">Unsaved</Badge> : undefined} />
          <CardBody className="flex flex-col gap-4">
            <Field htmlFor="p-status">
              <Select id="p-status" value={p.status} onChange={(e) => upd({ status: e.target.value as ProductDraft["status"] })}>
                <option value="ACTIVE">Active: visible in store</option>
                <option value="DRAFT">Draft: hidden</option>
                <option value="ARCHIVED">Archived</option>
              </Select>
            </Field>
            <label className="flex items-center justify-between gap-3 text-sm text-ink">
              Featured on storefront
              <Switch checked={p.isFeatured} onCheckedChange={(v) => upd({ isFeatured: v })} />
            </label>
            <div className="flex flex-col gap-2">
              <Button type="submit" loading={pending}>
                Save product
              </Button>
              {p.status === "DRAFT" && (
                <Button type="button" variant="secondary" disabled={pending} onClick={() => submit("ACTIVE")}>
                  Save & publish
                </Button>
              )}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Organization" />
          <CardBody className="flex flex-col gap-4">
            <Field label="Product type" htmlFor="p-type">
              <Select id="p-type" value={p.type} onChange={(e) => upd({ type: e.target.value as ProductDraft["type"] })}>
                <option value="PHYSICAL">Physical product</option>
                <option value="DIGITAL">Digital product</option>
                <option value="SERVICE">Service</option>
              </Select>
            </Field>
            <Field label="Category" htmlFor="p-cat" aside={<Link href="/vendor/catalog" className="text-xs font-medium text-brand hover:underline">Manage</Link>}>
              <Select id="p-cat" value={p.categoryId ?? ""} onChange={(e) => upd({ categoryId: e.target.value || null })}>
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Brand" htmlFor="p-brand">
              <Select id="p-brand" value={p.brandId ?? ""} onChange={(e) => upd({ brandId: e.target.value || null })}>
                <option value="">No brand</option>
                {brands.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            {collections.length > 0 && (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1.5 text-[13px] font-medium text-ink">Collections</legend>
                {collections.map((c) => (
                  <label key={c.id} className="flex items-center gap-2.5 text-sm text-ink">
                    <Checkbox
                      checked={p.collectionIds.includes(c.id)}
                      onCheckedChange={(v) => upd({ collectionIds: v === true ? [...p.collectionIds, c.id] : p.collectionIds.filter((x) => x !== c.id) })}
                    />
                    {c.name}
                  </label>
                ))}
              </fieldset>
            )}
            <Field label="Tags" htmlFor="p-tags" hint="Help shoppers find this product in search.">
              <TagInput id="p-tags" value={p.tags} onChange={(tags) => upd({ tags })} placeholder="summer, cotton" />
            </Field>
          </CardBody>
        </Card>
      </div>
    </form>
  );
}

function VariantFields({ v, i, currency, isPhysical, onChange, expanded }: { v: VariantDraft; i: number; currency: string; isPhysical: boolean; onChange: (p: Partial<VariantDraft>) => void; expanded?: boolean }) {
  const margin = v.priceMinor && v.costMinor ? Math.round(((v.priceMinor - v.costMinor) / v.priceMinor) * 100) : null;
  return (
    <div className={cn("grid gap-4", expanded && "sm:grid-cols-3")}>
      <Field label="Price" htmlFor={`v-price-${i}`} required error={v.priceMinor == null ? "Enter a price" : undefined}>
        <MoneyInput id={`v-price-${i}`} value={v.priceMinor} onChange={(m) => onChange({ priceMinor: m })} currency={currency} />
      </Field>
      <Field label="Compare-at price" htmlFor={`v-cmp-${i}`} hint="Shown struck through when higher than the price.">
        <MoneyInput id={`v-cmp-${i}`} value={v.compareAtMinor} onChange={(m) => onChange({ compareAtMinor: m })} currency={currency} />
      </Field>
      <Field label="Cost per item" htmlFor={`v-cost-${i}`} hint={margin != null ? `Margin ${margin}% · profit ${formatMoney((v.priceMinor ?? 0) - (v.costMinor ?? 0), currency)}` : "Private. Used for profit reports."}>
        <MoneyInput id={`v-cost-${i}`} value={v.costMinor} onChange={(m) => onChange({ costMinor: m })} currency={currency} />
      </Field>
      <Field label="SKU" htmlFor={`v-sku-${i}`}>
        <Input id={`v-sku-${i}`} value={v.sku} onChange={(e) => onChange({ sku: e.target.value })} maxLength={64} />
      </Field>
      {isPhysical && (
        <>
          {v.id ? (
            <Field label="In stock" hint={v.trackInventory ? "Adjust on the Inventory page." : undefined}>
              <div className="flex h-9 items-center text-sm text-ink">
                {v.trackInventory ? (
                  <>
                    <span className="tabular font-medium">{v.onHand ?? 0}</span>
                    <Link href="/vendor/inventory" className="ml-3 text-[13px] font-medium text-brand hover:underline">Adjust</Link>
                  </>
                ) : (
                  <span className="text-muted">Not tracked</span>
                )}
              </div>
            </Field>
          ) : (
            <Field label="Opening stock" htmlFor={`v-stock-${i}`}>
              <Input id={`v-stock-${i}`} type="number" min={0} value={v.initialStock} disabled={!v.trackInventory} onChange={(e) => onChange({ initialStock: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
            </Field>
          )}
          <Field label="Low-stock alert at" htmlFor={`v-low-${i}`}>
            <Input id={`v-low-${i}`} type="number" min={0} value={v.lowStockThreshold} onChange={(e) => onChange({ lowStockThreshold: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
          </Field>
          <div className="flex flex-col gap-2.5 sm:col-span-3">
            <label className="flex items-center gap-2.5 text-sm text-ink">
              <Checkbox checked={v.trackInventory} onCheckedChange={(c) => onChange({ trackInventory: c === true })} /> Track stock for this product
            </label>
            <label className="flex items-center gap-2.5 text-sm text-ink">
              <Checkbox checked={v.allowBackorder} disabled={!v.trackInventory} onCheckedChange={(c) => onChange({ allowBackorder: c === true })} /> Keep selling when out of stock
            </label>
          </div>
        </>
      )}
    </div>
  );
}

export function emptyProductDraft(): ProductDraft {
  return {
    id: null,
    name: "",
    slug: "",
    type: "PHYSICAL",
    status: "DRAFT",
    shortDescription: "",
    description: "",
    specifications: [],
    categoryId: null,
    brandId: null,
    tags: [],
    isFeatured: false,
    options: [],
    variants: [blankVariant()],
    images: [],
    seoTitle: "",
    seoDescription: "",
    collectionIds: [],
  };
}
