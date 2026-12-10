"use client";

import * as React from "react";
import Papa from "papaparse";
import { CheckCircle2, FileUp, Upload, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Notice } from "@/components/ui/primitives";
import { useAction } from "@/components/app/use-action";
import { useVendorActions } from "@/components/app/vendor-kit";

const TEMPLATE = "name,sku,price,compare_at_price,stock,category,status,description,image_url\nAnkara Wrap Dress,DRS-001,25000,32000,12,Dresses,active,Hand-finished cotton wrap dress,https://\n";

export function ImportDialog() {
  const { importProductsAction } = useVendorActions();
  const [open, setOpen] = React.useState(false);
  const [rows, setRows] = React.useState<Record<string, string>[] | null>(null);
  const [fileName, setFileName] = React.useState("");
  const [parseError, setParseError] = React.useState<string | null>(null);
  const [results, setResults] = React.useState<{ row: number; ok: boolean; message: string }[] | null>(null);
  const { run, pending } = useAction(importProductsAction, { success: false, onSuccess: (r) => setResults(r) });

  const reset = () => {
    setRows(null);
    setFileName("");
    setParseError(null);
    setResults(null);
  };

  const ok = results?.filter((r) => r.ok).length ?? 0;
  const failed = results?.filter((r) => !r.ok) ?? [];

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button variant="secondary"><Upload /> Import</Button>
      </DialogTrigger>
      <DialogContent
        title="Import products from CSV"
        description="One row per product. Up to 500 rows per file. Unknown categories are created for you."
        footer={
          results ? (
            <DialogClose asChild><Button>Done</Button></DialogClose>
          ) : (
            <>
              <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
              <Button loading={pending} disabled={!rows?.length} onClick={() => rows && run(rows)}>
                Import {rows?.length ?? 0} row{rows?.length === 1 ? "" : "s"}
              </Button>
            </>
          )
        }
      >
        {results ? (
          <div className="flex flex-col gap-3">
            <Notice tone={failed.length ? "warning" : "success"} title={`${ok} of ${results.length} rows imported`}>
              {failed.length ? "Fix the rows below and import them again." : "All products were added."}
            </Notice>
            {failed.length > 0 && (
              <ul className="max-h-64 divide-y divide-line overflow-y-auto rounded-lg border border-line text-sm scrollbar-thin">
                {failed.map((r) => (
                  <li key={r.row} className="flex gap-2 px-3 py-2">
                    <XCircle className="mt-0.5 size-4 shrink-0 text-danger-strong" aria-hidden />
                    <span><span className="font-medium">Row {r.row}:</span> <span className="text-ink-2">{r.message}</span></span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-line-strong bg-surface-2/50 px-4 py-8 text-center hover:border-brand">
              <FileUp className="size-6 text-muted" />
              <span className="text-sm font-medium text-ink">{fileName || "Choose a CSV file"}</span>
              <span className="text-xs text-muted">{rows ? `${rows.length} rows ready` : "Columns: name, sku, price, compare_at_price, stock, category, status, description, image_url"}</span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setFileName(f.name);
                  setParseError(null);
                  if (f.size > 2 * 1024 * 1024) {
                    setParseError("File is larger than 2 MB. Split it into smaller files.");
                    setRows(null);
                    return;
                  }
                  Papa.parse<Record<string, string>>(f, {
                    header: true,
                    skipEmptyLines: "greedy",
                    complete: (res) => {
                      if (!res.meta.fields?.some((h) => h.trim().toLowerCase() === "name") || !res.meta.fields?.some((h) => h.trim().toLowerCase() === "price")) {
                        setParseError("The file needs at least the 'name' and 'price' columns.");
                        setRows(null);
                      } else if (res.data.length > 500) {
                        setParseError(`The file has ${res.data.length} rows; import at most 500 at a time.`);
                        setRows(null);
                      } else setRows(res.data);
                    },
                    error: (err) => setParseError(err.message),
                  });
                }}
              />
            </label>
            {parseError && <Notice tone="danger">{parseError}</Notice>}
            {rows && rows.length > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <CheckCircle2 className="size-3.5 text-success" /> First row: {rows[0].name ?? "—"} · {rows[0].price ?? "—"}
              </p>
            )}
            <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="sapok-products-template.csv" className="text-[13px] font-medium text-brand hover:underline">
              Download a template
            </a>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
