"use client";

/** Size, aspect ratio, megapixels and print size for many images at once. */
import { useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, ErrorNote, Select, downloadBlob } from "../../design/components/ui";
import { formatBytes } from "../../files/folder";
import { csvCell, megapixels, orientation, printSize, ratioLabel } from "../dims";
import { ImageDrop } from "./shared";

interface Row {
  id: number;
  name: string;
  type: string;
  bytes: number;
  w: number;
  h: number;
}

let ids = 1;

async function measure(f: File): Promise<Row> {
  // SVGs have no fixed pixel size; an <img> gives their intrinsic size.
  if (f.type === "image/svg+xml" || /\.svg$/i.test(f.name)) {
    const url = URL.createObjectURL(f);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { id: ids++, name: f.name, type: "SVG", bytes: f.size, w: img.naturalWidth, h: img.naturalHeight };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const b = await createImageBitmap(f, { imageOrientation: "from-image" });
  const row = { id: ids++, name: f.name, type: (f.type.split("/")[1] || f.name.split(".").pop() || "?").toUpperCase().replace("JPEG", "JPG").replace("SVG+XML", "SVG"), bytes: f.size, w: b.width, h: b.height };
  b.close();
  return row;
}

export default function ImageDimensions() {
  const [rows, setRows] = useState<Row[]>([]);
  const [dpi, setDpi] = useState(300);
  const [unit, setUnit] = useState<"in" | "cm">("in");
  const [bad, setBad] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const add = async (files: File[]) => {
    setBusy(true);
    const got: Row[] = [];
    const failed: string[] = [];
    for (const f of files) {
      try {
        got.push(await measure(f));
      } catch {
        failed.push(f.name);
      }
    }
    setBad(failed);
    setRows((cur) => [...cur, ...got]);
    setBusy(false);
  };

  const sample = () => {
    const sizes: [string, number, number][] = [["photo.jpg", 4032, 3024], ["banner.png", 1500, 500], ["story.png", 1080, 1920], ["icon.png", 512, 512], ["scan.png", 2480, 3508]];
    setRows((cur) => [...cur, ...sizes.map(([name, w, h]) => ({ id: ids++, name, type: name.split(".")[1].toUpperCase(), bytes: Math.round(w * h * 0.4), w, h }))]);
  };

  const csv = () => {
    const head = ["File", "Type", "Width (px)", "Height (px)", "Aspect ratio", "Orientation", "Megapixels", `Print width at ${dpi} DPI (${unit})`, `Print height at ${dpi} DPI (${unit})`, "File size (bytes)"];
    const body = rows.map((r) => {
      const p = printSize(r.w, r.h, dpi)[unit];
      return [r.name, r.type, r.w, r.h, ratioLabel(r.w, r.h), orientation(r.w, r.h), megapixels(r.w, r.h), p[0], p[1], r.bytes];
    });
    const text = [head, ...body].map((line) => line.map(csvCell).join(",")).join("\r\n");
    downloadBlob(new Blob(["\ufeff" + text], { type: "text/csv" }), "image-dimensions.csv");
  };

  return (
    <div className="space-y-5">
      <ImageDrop multiple accept="image/*,.svg" onFiles={add} onSample={sample} title="Drop images, or click to choose" subtitle="As many as you like. Only their size is read; nothing is uploaded." />
      {bad.length > 0 && <ErrorNote>{`Couldn't open ${bad.length === 1 ? bad[0] : `${bad.length} files`}. HEIC and RAW photos usually can't be opened by browsers.`}</ErrorNote>}
      {busy && <p className="text-body-md text-on-surface-variant">Reading…</p>}
      {rows.length > 0 && (
        <section className={`${CARD} p-3 sm:p-5 space-y-4 min-w-0`} aria-label="Image sizes">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-48">
              <Select id="dim-dpi" label="Print resolution" value={String(dpi)} onChange={(v) => setDpi(Number(v))} options={[72, 96, 150, 200, 240, 300, 600].map((d) => ({ value: String(d), label: `${d} DPI${d === 300 ? " (photos)" : d === 150 ? " (posters)" : ""}` }))} />
            </div>
            <div className="w-36">
              <Select id="dim-unit" label="Print size in" value={unit} onChange={(v) => setUnit(v as "in" | "cm")} options={[{ value: "in", label: "Inches" }, { value: "cm", label: "Centimetres" }]} />
            </div>
            <div className="flex flex-wrap gap-2 ml-auto">
              <button type="button" className={BTN} onClick={csv}>
                <Icon name="download" size={16} />
                Download CSV
              </button>
              <button type="button" className={BTN} onClick={() => setRows([])}>
                <Icon name="delete_sweep" size={16} />
                Clear
              </button>
            </div>
          </div>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Table of image sizes">
            <table className="w-full text-body-sm tabular-nums">
              <thead>
                <tr className="text-left text-label-sm text-on-surface-variant">
                  <th className="py-2 pr-3 font-medium">File</th>
                  <th className="py-2 pr-3 font-medium">Size (px)</th>
                  <th className="py-2 pr-3 font-medium">Ratio</th>
                  <th className="py-2 pr-3 font-medium">Megapixels</th>
                  <th className="py-2 pr-3 font-medium whitespace-nowrap">Print at {dpi} DPI</th>
                  <th className="py-2 pr-3 font-medium">File size</th>
                  <th className="py-2 font-medium">
                    <span className="sr-only">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {rows.map((r) => {
                  const p = printSize(r.w, r.h, dpi)[unit];
                  return (
                    <tr key={r.id} className="text-on-surface">
                      <td className="py-2 pr-3 max-w-[220px]">
                        <span className="block truncate" title={r.name}>
                          {r.name}
                        </span>
                        <span className="text-label-sm text-on-surface-variant">
                          {r.type} · {orientation(r.w, r.h)}
                        </span>
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        {r.w} × {r.h}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">{ratioLabel(r.w, r.h)}</td>
                      <td className="py-2 pr-3">{megapixels(r.w, r.h)}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        {p[0]} × {p[1]} {unit}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">{formatBytes(r.bytes)}</td>
                      <td className="py-2 text-right">
                        <button type="button" className={`${BTN} !px-2`} aria-label={`Remove ${r.name}`} onClick={() => setRows((cur) => cur.filter((x) => x.id !== r.id))}>
                          <Icon name="close" size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-label-sm text-on-surface-variant">
            Size is shown the right way up, as photo apps show it. Print size is how big the image prints at {dpi} pixels per inch.
          </p>
        </section>
      )}
    </div>
  );
}
