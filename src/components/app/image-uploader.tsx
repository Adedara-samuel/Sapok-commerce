"use client";

import * as React from "react";
import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, ImagePlus, Link2, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import type { ActionResult } from "@/server/http";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/utils";

export type UploadedImage = { url: string; publicId?: string | null; alt?: string | null };
type Signed = { uploadUrl: string; apiKey: string; timestamp: number; signature: string; folder: string; allowedFormats: string; maxBytes: number };

async function uploadToCloudinary(file: File, s: Signed): Promise<UploadedImage> {
  if (file.size > s.maxBytes) throw new Error(`${file.name} is larger than ${Math.round(s.maxBytes / 1024 / 1024)} MB`);
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) throw new Error(`${file.name}: use JPG, PNG, WebP or AVIF`);
  const fd = new FormData();
  fd.append("file", file);
  fd.append("api_key", s.apiKey);
  fd.append("timestamp", String(s.timestamp));
  fd.append("signature", s.signature);
  fd.append("folder", s.folder);
  fd.append("allowed_formats", s.allowedFormats);
  const res = await fetch(s.uploadUrl, { method: "POST", body: fd });
  const json = (await res.json().catch(() => ({}))) as { secure_url?: string; public_id?: string; error?: { message?: string } };
  if (!res.ok || !json.secure_url) throw new Error(json.error?.message ?? `Upload failed (${res.status})`);
  return { url: json.secure_url, publicId: json.public_id ?? null };
}

function Tile({ img, index, onRemove }: { img: UploadedImage; index: number; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: img.url });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("group relative aspect-square overflow-hidden rounded-lg border border-line bg-surface-2", isDragging && "z-10 shadow-lg ring-2 ring-brand", index === 0 && "sm:col-span-2 sm:row-span-2")}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img.url} alt={img.alt ?? ""} className="size-full object-cover" />
      {index === 0 && <span className="absolute left-2 top-2 rounded-md bg-ink/70 px-1.5 py-0.5 text-[11px] font-medium text-white">Main image</span>}
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Reorder image ${index + 1}`}
        className="absolute bottom-2 left-2 grid size-7 cursor-grab place-items-center rounded-md bg-surface/90 text-ink-2 opacity-0 shadow-sm transition-opacity focus:opacity-100 group-hover:opacity-100 active:cursor-grabbing"
      >
        <GripVertical className="size-4" />
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove image ${index + 1}`}
        className="absolute right-2 top-2 grid size-7 place-items-center rounded-md bg-surface/90 text-ink-2 opacity-0 shadow-sm transition-opacity hover:text-danger-strong focus:opacity-100 group-hover:opacity-100"
      >
        <X className="size-4" />
      </button>
    </li>
  );
}

export function ImageUploader({
  value,
  onChange,
  sign,
  max = 12,
  single = false,
}: {
  value: UploadedImage[];
  onChange: (v: UploadedImage[]) => void;
  sign: () => Promise<ActionResult<Signed>>;
  max?: number;
  single?: boolean;
}) {
  const [busy, setBusy] = React.useState(0);
  const [urlMode, setUrlMode] = React.useState(false);
  const [url, setUrl] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const dndId = React.useId(); // stable across server and client (avoids hydration mismatch)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const limit = single ? 1 : max;
  const room = limit - value.length;

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = [...files].slice(0, single ? 1 : room);
    const signed = await sign();
    if (!signed.ok) {
      toast.error(signed.error);
      setUrlMode(true);
      return;
    }
    setBusy(list.length);
    const added: UploadedImage[] = [];
    for (const f of list) {
      try {
        added.push(await uploadToCloudinary(f, signed.data));
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setBusy((b) => b - 1);
      }
    }
    if (added.length) onChange(single ? added.slice(0, 1) : [...value, ...added].slice(0, limit));
    if (inputRef.current) inputRef.current.value = "";
  };

  const addUrl = () => {
    const u = url.trim();
    if (!/^https:\/\/\S+$/.test(u)) {
      toast.error("Use a full https:// image address");
      return;
    }
    if (value.some((v) => v.url === u)) {
      toast.error("That image is already added");
      return;
    }
    onChange(single ? [{ url: u }] : [...value, { url: u }].slice(0, limit));
    setUrl("");
    setUrlMode(false);
  };

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = value.findIndex((v) => v.url === e.active.id);
    const to = value.findIndex((v) => v.url === e.over!.id);
    onChange(arrayMove(value, from, to));
  };

  return (
    <div className="flex flex-col gap-3">
      {value.length > 0 && (
        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={value.map((v) => v.url)} strategy={rectSortingStrategy}>
            <ul className={cn("grid gap-2", single ? "grid-cols-1 max-w-[200px]" : "grid-cols-3 sm:grid-cols-5")}>
              {value.map((img, i) => (
                <Tile key={img.url} img={img} index={single ? 1 : i} onRemove={() => onChange(value.filter((v) => v.url !== img.url))} />
              ))}
              {Array.from({ length: busy }).map((_, i) => (
                <li key={`busy-${i}`} className="grid aspect-square place-items-center rounded-lg border border-dashed border-line-strong bg-surface-2">
                  <Loader2 className="size-5 animate-spin text-muted" />
                </li>
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
      {room > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" size="sm" loading={busy > 0} onClick={() => inputRef.current?.click()}>
              <ImagePlus /> Upload {single ? "image" : "images"}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setUrlMode((m) => !m)}>
              <Link2 /> Add from URL
            </Button>
            <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple={!single} className="sr-only" onChange={(e) => onFiles(e.target.files)} aria-label="Upload images" />
          </div>
          {urlMode && (
            <div className="flex gap-2">
              <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" aria-label="Image URL" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addUrl(); } }} />
              <Button type="button" variant="secondary" onClick={addUrl}>Add</Button>
            </div>
          )}
          <p className="text-xs text-muted">{single ? "JPG, PNG or WebP, up to 8 MB." : `JPG, PNG or WebP, up to 8 MB each. Drag to reorder; the first image is the main one. ${value.length}/${limit}`}</p>
        </div>
      )}
    </div>
  );
}
