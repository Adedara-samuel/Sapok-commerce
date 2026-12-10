"use client";

import * as React from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronLeft, Eye, EyeOff, GripVertical, History, Laptop, Lock, Plus, RefreshCw, Rocket, Smartphone, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { FONT_KEYS, FONT_LABEL, SECTION_LABEL, newSection, themeConfigSchema, type SectionType, type ThemeConfig, type ThemeSection } from "@/lib/themes/schema";
import { Button } from "@/components/ui/button";
import { Badge, Notice } from "@/components/ui/primitives";
import { ConfirmDialog, Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from "@/components/ui/overlay";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { ColorField } from "@/components/ui/color-field";
import { useAction } from "@/components/app/use-action";
import { cn, formatDateTime } from "@/lib/utils";
import { useVendorActions } from "@/components/app/vendor-kit";
import { SectionForm } from "./section-forms";

type Version = { id: string; version: number; createdAt: string };

function SortableRow({ s, active, locked, onSelect, onToggle, onRemove }: { s: ThemeSection; active: boolean; locked: boolean; onSelect: () => void; onToggle: () => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: s.id, disabled: locked });
  const title = "heading" in s && s.heading ? s.heading : SECTION_LABEL[s.type];
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("group flex items-center gap-1 rounded-lg border bg-surface pr-1", active ? "border-brand bg-brand-soft/40" : "border-line", isDragging && "z-10 shadow-lg")}>
      <button type="button" {...attributes} {...listeners} disabled={locked} aria-label={`Reorder ${title}`} className="grid h-10 w-7 shrink-0 cursor-grab place-items-center text-faint hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 active:cursor-grabbing">
        <GripVertical className="size-4" />
      </button>
      <button type="button" onClick={onSelect} className={cn("min-w-0 flex-1 py-2 text-left", !s.visible && "opacity-50")}>
        <span className="block truncate text-[13px] font-medium text-ink">{title}</span>
        <span className="block text-[11px] text-muted">{SECTION_LABEL[s.type]}</span>
      </button>
      <button type="button" onClick={onToggle} aria-label={s.visible ? `Hide ${title}` : `Show ${title}`} className="grid size-7 place-items-center rounded text-muted hover:bg-surface-2 hover:text-ink">
        {s.visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
      </button>
      <button type="button" onClick={onRemove} disabled={locked} aria-label={`Remove ${title}`} className="grid size-7 place-items-center rounded text-muted hover:bg-danger-soft hover:text-danger-strong disabled:opacity-30">
        <Trash2 className="size-3.5" />
      </button>
    </li>
  );
}

export function StoreEditor({
  themeId,
  templateName,
  initial,
  published,
  advanced,
  previewUrl,
  liveUrl,
  versions,
  categories,
  canPublish,
}: {
  themeId: string;
  templateName: string;
  initial: ThemeConfig;
  published: ThemeConfig | null;
  advanced: boolean;
  previewUrl: string;
  liveUrl: string | null;
  versions: Version[];
  categories: { slug: string; name: string }[];
  canPublish: boolean;
}) {
  const { discardDraftAction, publishDraftAction, restoreVersionAction, saveDraftAction, signUploadAction } = useVendorActions();
  const [cfg, setCfg] = React.useState<ThemeConfig>(initial);
  const [saved, setSaved] = React.useState<string>(JSON.stringify(initial));
  const [tab, setTab] = React.useState<"sections" | "style" | "layout" | "history">("sections");
  const [selected, setSelected] = React.useState<string | null>(null);
  const [device, setDevice] = React.useState<"desktop" | "mobile">("desktop");
  const [frameKey, setFrameKey] = React.useState(0);
  const dirty = JSON.stringify(cfg) !== saved;
  const hasUnpublished = published ? JSON.stringify(published) !== saved : true;
  const sign = React.useCallback(() => signUploadAction("store"), [signUploadAction]);
  const dndId = React.useId(); // stable across server and client (avoids hydration mismatch)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const save = useAction(saveDraftAction, { success: false, onSuccess: () => { setSaved(JSON.stringify(cfg)); setFrameKey((k) => k + 1); } });
  const publish = useAction(publishDraftAction);
  const discard = useAction(discardDraftAction);
  const restore = useAction(restoreVersionAction);

  React.useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  // After a server-side discard/restore the draft content changes; reset to it.
  // Keyed on content (not object identity) so routine refreshes never wipe edits.
  const initialJson = JSON.stringify(initial);
  const firstRender = React.useRef(true);
  React.useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setCfg(JSON.parse(initialJson) as ThemeConfig);
    setSaved(initialJson);
    setFrameKey((k) => k + 1);
  }, [initialJson]);

  const upd = (patch: Partial<ThemeConfig>) => setCfg((c) => ({ ...c, ...patch }));
  const setSection = (id: string, patch: Partial<ThemeSection>) => setCfg((c) => ({ ...c, sections: c.sections.map((s) => (s.id === id ? ({ ...s, ...patch } as ThemeSection) : s)) }));
  const sel = cfg.sections.find((s) => s.id === selected) ?? null;

  const saveDraft = async () => {
    const parsed = themeConfigSchema.safeParse(cfg);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Some fields are invalid");
      return false;
    }
    const r = await save.run(themeId, parsed.data);
    if (r.ok) toast.success("Draft saved");
    return r.ok;
  };

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = cfg.sections.findIndex((s) => s.id === e.active.id);
    const to = cfg.sections.findIndex((s) => s.id === e.over!.id);
    upd({ sections: arrayMove(cfg.sections, from, to) });
  };

  const LockNote = !advanced ? (
    <Notice tone="brand" className="text-xs">
      <span className="flex items-start gap-2">
        <Lock className="mt-0.5 size-3.5 shrink-0" /> Your plan lets you edit text, images, colours and the announcement bar. Upgrade for section reordering, layouts and fonts.
      </span>
    </Notice>
  ) : null;

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col gap-4 lg:flex-row">
      {/* Panel */}
      <aside className="flex w-full shrink-0 flex-col rounded-xl border border-line bg-surface lg:w-[360px]">
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-ink">{templateName}</div>
            <div className="text-xs text-muted">{dirty ? "Unsaved changes" : hasUnpublished ? "Draft not yet published" : "Up to date with live store"}</div>
          </div>
          {dirty ? <Badge tone="warning">Unsaved</Badge> : hasUnpublished ? <Badge tone="info">Draft</Badge> : <Badge tone="success">Live</Badge>}
        </div>
        <div className="flex border-b border-line px-2" role="tablist">
          {(
            [
              ["sections", "Sections"],
              ["style", "Style"],
              ["layout", "Layout"],
              ["history", "History"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setSelected(null); }} className={cn("-mb-px border-b-2 px-3 py-2.5 text-[13px] font-medium", tab === k ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink")}>
              {l}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {tab === "sections" && !sel && (
            <div className="flex flex-col gap-3">
              {LockNote}
              <label className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2.5">
                <span className="text-[13px] font-medium text-ink">Announcement bar</span>
                <Switch checked={cfg.announcement.enabled} onCheckedChange={(v) => upd({ announcement: { ...cfg.announcement, enabled: v } })} />
              </label>
              {cfg.announcement.enabled && (
                <div className="grid gap-2">
                  <Input aria-label="Announcement text" value={cfg.announcement.text} maxLength={140} onChange={(e) => upd({ announcement: { ...cfg.announcement, text: e.target.value } })} />
                  <Input aria-label="Announcement link" value={cfg.announcement.href} maxLength={200} placeholder="Optional link, e.g. /shop" onChange={(e) => upd({ announcement: { ...cfg.announcement, href: e.target.value } })} />
                </div>
              )}
              <div className="eyebrow mt-2">Home page sections</div>
              <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={cfg.sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                  <ul className="flex flex-col gap-1.5">
                    {cfg.sections.map((s) => (
                      <SortableRow
                        key={s.id}
                        s={s}
                        active={false}
                        locked={!advanced}
                        onSelect={() => setSelected(s.id)}
                        onToggle={() => setSection(s.id, { visible: !s.visible })}
                        onRemove={() => upd({ sections: cfg.sections.filter((x) => x.id !== s.id) })}
                      />
                    ))}
                  </ul>
                </SortableContext>
              </DndContext>
              <Dropdown>
                <DropdownTrigger asChild>
                  <Button variant="secondary" size="sm" disabled={!advanced || cfg.sections.length >= 20}>
                    <Plus /> Add section
                  </Button>
                </DropdownTrigger>
                <DropdownContent align="start" className="max-h-80 overflow-y-auto">
                  {(Object.keys(SECTION_LABEL) as SectionType[]).map((t) => (
                    <DropdownItem
                      key={t}
                      onSelect={() => {
                        const s = newSection(t);
                        upd({ sections: [...cfg.sections, s] });
                        setSelected(s.id);
                      }}
                    >
                      {SECTION_LABEL[t]}
                    </DropdownItem>
                  ))}
                </DropdownContent>
              </Dropdown>
            </div>
          )}

          {tab === "sections" && sel && (
            <div className="flex flex-col gap-4">
              <button onClick={() => setSelected(null)} className="inline-flex items-center gap-1 self-start text-[13px] text-muted hover:text-ink">
                <ChevronLeft className="size-3.5" /> All sections
              </button>
              <h3 className="text-sm font-semibold text-ink">{SECTION_LABEL[sel.type]}</h3>
              <SectionForm s={sel} set={(patch) => setSection(sel.id, patch)} sign={sign} locked={!advanced} categories={categories} />
            </div>
          )}

          {tab === "style" && (
            <div className="flex flex-col gap-5">
              {LockNote}
              <section className="flex flex-col gap-2">
                <div className="eyebrow">Colours</div>
                {(
                  [
                    ["primary", "Brand / buttons"],
                    ["primaryText", "Button text"],
                    ["accent", "Accent"],
                    ["background", "Page background"],
                    ["surface", "Cards"],
                    ["text", "Text"],
                    ["muted", "Secondary text"],
                    ["border", "Borders"],
                  ] as const
                ).map(([k, l]) => (
                  <ColorField key={k} label={l} value={cfg.colors[k]} onChange={(v) => upd({ colors: { ...cfg.colors, [k]: v } })} />
                ))}
              </section>
              <section className="flex flex-col gap-3">
                <div className="eyebrow">Typography</div>
                <Field label="Heading font" htmlFor="f-head">
                  <Select id="f-head" value={cfg.fonts.heading} disabled={!advanced} onChange={(e) => upd({ fonts: { ...cfg.fonts, heading: e.target.value as ThemeConfig["fonts"]["heading"] } })}>
                    {FONT_KEYS.map((f) => (
                      <option key={f} value={f}>{FONT_LABEL[f]}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Body font" htmlFor="f-body">
                  <Select id="f-body" value={cfg.fonts.body} disabled={!advanced} onChange={(e) => upd({ fonts: { ...cfg.fonts, body: e.target.value as ThemeConfig["fonts"]["body"] } })}>
                    {FONT_KEYS.map((f) => (
                      <option key={f} value={f}>{FONT_LABEL[f]}</option>
                    ))}
                  </Select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Heading weight" htmlFor="f-w">
                    <Select id="f-w" value={cfg.headingStyle.weight} onChange={(e) => upd({ headingStyle: { ...cfg.headingStyle, weight: e.target.value as ThemeConfig["headingStyle"]["weight"] } })}>
                      {["400", "500", "600", "700", "800"].map((w) => (
                        <option key={w} value={w}>{w}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Letter spacing" htmlFor="f-t">
                    <Select id="f-t" value={cfg.headingStyle.tracking} onChange={(e) => upd({ headingStyle: { ...cfg.headingStyle, tracking: e.target.value as ThemeConfig["headingStyle"]["tracking"] } })}>
                      <option value="tight">Tight</option>
                      <option value="normal">Normal</option>
                      <option value="wide">Wide</option>
                    </Select>
                  </Field>
                </div>
                <label className="flex items-center justify-between text-sm text-ink">
                  Uppercase headings
                  <Switch checked={cfg.headingStyle.uppercase} onCheckedChange={(v) => upd({ headingStyle: { ...cfg.headingStyle, uppercase: v } })} />
                </label>
              </section>
              <Field label="Corner style" htmlFor="f-r">
                <Select id="f-r" value={cfg.radius} disabled={!advanced} onChange={(e) => upd({ radius: e.target.value as ThemeConfig["radius"] })}>
                  <option value="none">Square</option>
                  <option value="sm">Slightly rounded</option>
                  <option value="md">Rounded</option>
                  <option value="lg">Very rounded</option>
                  <option value="full">Pill</option>
                </Select>
              </Field>
            </div>
          )}

          {tab === "layout" && (
            <div className="flex flex-col gap-5">
              {LockNote}
              <section className="flex flex-col gap-3">
                <div className="eyebrow">Header</div>
                <Field label="Header style" htmlFor="h-v">
                  <Select id="h-v" value={cfg.header.variant} disabled={!advanced} onChange={(e) => upd({ header: { ...cfg.header, variant: e.target.value as ThemeConfig["header"]["variant"] } })}>
                    <option value="classic">Classic</option>
                    <option value="centered">Centred logo</option>
                    <option value="minimal">Minimal</option>
                    <option value="bold">Bold</option>
                    <option value="marketplace">Marketplace (big search, departments, mobile tab bar)</option>
                  </Select>
                </Field>
                <Field label="Categories in menu" htmlFor="h-n">
                  <Select id="h-n" value={String(cfg.header.navCategoryCount)} onChange={(e) => upd({ header: { ...cfg.header, navCategoryCount: Number(e.target.value) } })}>
                    {[0, 2, 3, 4, 5, 6, 8].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </Select>
                </Field>
                <label className="flex items-center justify-between text-sm text-ink">
                  Sticky header <Switch checked={cfg.header.sticky} onCheckedChange={(v) => upd({ header: { ...cfg.header, sticky: v } })} />
                </label>
                <label className="flex items-center justify-between text-sm text-ink">
                  Show search <Switch checked={cfg.header.showSearch} onCheckedChange={(v) => upd({ header: { ...cfg.header, showSearch: v } })} />
                </label>
              </section>
              <section className="flex flex-col gap-3">
                <div className="eyebrow">Product cards</div>
                <Field label="Card style" htmlFor="pc-v">
                  <Select id="pc-v" value={cfg.productCard.variant} disabled={!advanced} onChange={(e) => upd({ productCard: { ...cfg.productCard, variant: e.target.value as ThemeConfig["productCard"]["variant"] } })}>
                    <option value="minimal">Minimal</option>
                    <option value="bordered">Bordered</option>
                    <option value="overlay">Overlay</option>
                    <option value="compact">Compact</option>
                    <option value="spec">Specs</option>
                    <option value="menu">Menu</option>
                    <option value="marketplace">Marketplace (ratings, sold count, round add button)</option>
                  </Select>
                </Field>
                <Field label="Image shape" htmlFor="pc-a">
                  <Select id="pc-a" value={cfg.productCard.aspect} onChange={(e) => upd({ productCard: { ...cfg.productCard, aspect: e.target.value as ThemeConfig["productCard"]["aspect"] } })}>
                    <option value="portrait">Portrait</option>
                    <option value="square">Square</option>
                    <option value="landscape">Landscape</option>
                  </Select>
                </Field>
                <label className="flex items-center justify-between text-sm text-ink">
                  Quick add button <Switch checked={cfg.productCard.showQuickAdd} onCheckedChange={(v) => upd({ productCard: { ...cfg.productCard, showQuickAdd: v } })} />
                </label>
                <label className="flex items-center justify-between text-sm text-ink">
                  Show brand <Switch checked={cfg.productCard.showBrand} onCheckedChange={(v) => upd({ productCard: { ...cfg.productCard, showBrand: v } })} />
                </label>
              </section>
              <section className="flex flex-col gap-3">
                <div className="eyebrow">Product page</div>
                <Field label="Layout" htmlFor="pp-l">
                  <Select id="pp-l" value={cfg.productPage.layout} disabled={!advanced} onChange={(e) => upd({ productPage: { ...cfg.productPage, layout: e.target.value as ThemeConfig["productPage"]["layout"] } })}>
                    <option value="gallery-left">Gallery on the left</option>
                    <option value="stacked">Stacked</option>
                    <option value="split">Split</option>
                  </Select>
                </Field>
                <Field label="Specifications heading" htmlFor="pp-s">
                  <Input id="pp-s" value={cfg.productPage.specsLabel} maxLength={40} onChange={(e) => upd({ productPage: { ...cfg.productPage, specsLabel: e.target.value } })} />
                </Field>
                <Field label="Trust note" htmlFor="pp-t" hint="e.g. Free exchanges within 14 days">
                  <Input id="pp-t" value={cfg.productPage.trustNote} maxLength={140} onChange={(e) => upd({ productPage: { ...cfg.productPage, trustNote: e.target.value } })} />
                </Field>
              </section>
              <section className="flex flex-col gap-3">
                <div className="eyebrow">Footer</div>
                <Field label="Footer style" htmlFor="ft-v">
                  <Select id="ft-v" value={cfg.footer.variant} disabled={!advanced} onChange={(e) => upd({ footer: { ...cfg.footer, variant: e.target.value as ThemeConfig["footer"]["variant"] } })}>
                    <option value="simple">Simple</option>
                    <option value="columns">Columns</option>
                    <option value="bold">Bold</option>
                  </Select>
                </Field>
                <Field label="Footer tagline" htmlFor="ft-t">
                  <Input id="ft-t" value={cfg.footer.tagline} maxLength={160} onChange={(e) => upd({ footer: { ...cfg.footer, tagline: e.target.value } })} />
                </Field>
              </section>
            </div>
          )}

          {tab === "history" && (
            <div className="flex flex-col gap-2">
              <p className="text-[13px] text-muted">Every publish is saved. Restoring copies a version into your draft so you can review it before publishing.</p>
              {versions.length === 0 && <p className="text-sm text-muted">No published versions yet.</p>}
              <ul className="flex flex-col gap-1.5">
                {versions.map((v, i) => (
                  <li key={v.id} className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2">
                    <div>
                      <div className="text-[13px] font-medium text-ink">
                        Version {v.version} {i === 0 && <Badge tone="success" className="ml-1">Live</Badge>}
                      </div>
                      <div className="text-xs text-muted">{formatDateTime(v.createdAt)}</div>
                    </div>
                    {i > 0 && (
                      <Button variant="ghost" size="sm" loading={restore.pending} onClick={() => restore.run(v.id)}>
                        <History /> Restore
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-line p-3">
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" loading={save.pending} disabled={!dirty} onClick={saveDraft}>
              Save draft
            </Button>
            {canPublish && (
              <ConfirmDialog
                trigger={
                  <Button className="flex-1" disabled={!dirty && !hasUnpublished}>
                    <Rocket /> Publish
                  </Button>
                }
                title="Publish to your live store?"
                description="Customers will see these changes immediately. The current live design is kept in History."
                tone="primary"
                confirmLabel="Publish"
                onConfirm={async () => {
                  if (dirty && !(await saveDraft())) return false;
                  const r = await publish.run(themeId);
                  if (r.ok) setFrameKey((k) => k + 1);
                  return r.ok ? undefined : false;
                }}
              />
            )}
          </div>
          {(hasUnpublished || dirty) && published && (
            <ConfirmDialog
              trigger={
                <button className="inline-flex items-center justify-center gap-1 text-xs text-muted hover:text-ink">
                  <Undo2 className="size-3" /> Discard draft and go back to the live design
                </button>
              }
              title="Discard your draft?"
              description="Unpublished changes will be lost."
              confirmLabel="Discard"
              onConfirm={async () => {
                await discard.run(themeId);
              }}
            />
          )}
        </div>
      </aside>

      {/* Preview */}
      <section className="flex min-h-[560px] flex-1 flex-col overflow-hidden rounded-xl border border-line bg-surface-2">
        <div className="flex items-center justify-between gap-2 border-b border-line bg-surface px-3 py-2">
          <div className="flex rounded-md border border-line p-0.5" role="group" aria-label="Preview size">
            <button onClick={() => setDevice("desktop")} aria-pressed={device === "desktop"} className={cn("grid size-7 place-items-center rounded", device === "desktop" ? "bg-surface-2 text-ink" : "text-muted")} aria-label="Desktop preview">
              <Laptop className="size-4" />
            </button>
            <button onClick={() => setDevice("mobile")} aria-pressed={device === "mobile"} className={cn("grid size-7 place-items-center rounded", device === "mobile" ? "bg-surface-2 text-ink" : "text-muted")} aria-label="Mobile preview">
              <Smartphone className="size-4" />
            </button>
          </div>
          <span className="truncate text-xs text-muted">{dirty ? "Save the draft to refresh the preview" : "Previewing your saved draft"}</span>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" aria-label="Reload preview" onClick={() => setFrameKey((k) => k + 1)}>
              <RefreshCw />
            </Button>
            {liveUrl && (
              <Button variant="ghost" size="sm" asChild>
                <a href={liveUrl} target="_blank" rel="noreferrer">
                  Live store
                </a>
              </Button>
            )}
          </div>
        </div>
        <div className="flex flex-1 justify-center overflow-auto p-3">
          <iframe
            key={frameKey}
            src={previewUrl}
            title="Store preview"
            className={cn("h-full min-h-[520px] rounded-lg border border-line bg-white shadow-sm transition-[width]", device === "mobile" ? "w-[390px]" : "w-full")}
          />
        </div>
      </section>
    </div>
  );
}
