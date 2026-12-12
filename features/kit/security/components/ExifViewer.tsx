"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import { EXIF_GROUPS, formatExifValue, toDms } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors";

type Tags = Record<string, unknown>;

/** Read and show a photo's metadata, with the GPS position called out. */
export default function ExifViewer() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [tags, setTags] = useState<Tags | null>(null);
  const [gps, setGps] = useState<{ latitude: number; longitude: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    let alive = true;
    setBusy(true);
    setError(null);
    (async () => {
      try {
        const exifr = (await import("exifr")).default;
        const all = (await exifr.parse(file, { tiff: true, exif: true, gps: true, iptc: true, xmp: true, icc: false, interop: false, mergeOutput: true, translateValues: true, reviveValues: true })) as Tags | undefined;
        const g = await exifr.gps(file).catch(() => undefined);
        if (!alive) return;
        setTags(all ?? {});
        setGps(g && Number.isFinite(g.latitude) && Number.isFinite(g.longitude) ? { latitude: g.latitude, longitude: g.longitude } : null);
      } catch {
        if (alive) setError("This file couldn't be read. Try a JPEG, HEIC, TIFF, PNG or WebP photo.");
      } finally {
        if (alive) setBusy(false);
      }
    })();
    return () => {
      alive = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const count = tags ? Object.keys(tags).length : 0;
  const shown = (key: string) => tags && tags[key] !== undefined && tags[key] !== null && tags[key] !== "";

  return (
    <div className="space-y-4">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
        }}
        className={`${CARD} flex flex-col sm:flex-row items-center gap-4 p-5 cursor-pointer border-2 border-dashed transition-colors ${over ? "border-on-surface" : "border-transparent"}`}
      >
        {preview ? (
          <img src={preview} alt="" className="h-28 w-28 rounded-xl object-cover bg-surface-container" />
        ) : (
          <span className="h-28 w-28 rounded-xl bg-surface-container-low inline-flex items-center justify-center">
            <Icon name="add_photo_alternate" size={32} className="text-on-surface-variant" />
          </span>
        )}
        <span className="text-center sm:text-left">
          <span className="block text-body-lg text-on-surface">{file ? file.name : "Choose a photo, or drop it here"}</span>
          <span className="block text-body-sm text-on-surface-variant">{file ? `${(file.size / 1048576).toFixed(2)} MB · ${busy ? "reading…" : `${count} tags found`}` : "JPEG, HEIC, TIFF, PNG or WebP. Read on your device; nothing is uploaded."}</span>
        </span>
        <input type="file" accept="image/*,.heic,.heif" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>

      {error && (
        <p role="alert" className="rounded-xl bg-error-container text-on-error-container px-4 py-3 text-body-md">
          {error}
        </p>
      )}

      {tags && !error && (
        <>
          <section className={`${CARD} p-5`} aria-label="Location">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-medium text-on-surface inline-flex items-center gap-2">
                  <Icon name={gps ? "location_on" : "location_off"} size={20} className={gps ? "text-error" : "text-on-surface-variant"} />
                  {gps ? "This photo shows where it was taken" : "No location in this photo"}
                </h2>
                {gps ? (
                  <p className="mt-1 text-body-md text-on-surface-variant">
                    <span className="font-mono text-on-surface">
                      {toDms(gps.latitude, true)} {toDms(gps.longitude, false)}
                    </span>{" "}
                    ({gps.latitude.toFixed(6)}, {gps.longitude.toFixed(6)}). Anyone you send the original file to can see this.
                  </p>
                ) : (
                  <p className="mt-1 text-body-md text-on-surface-variant">No GPS coordinates are stored.</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {gps && (
                  <a href={`https://www.openstreetmap.org/?mlat=${gps.latitude}&mlon=${gps.longitude}#map=17/${gps.latitude}/${gps.longitude}`} target="_blank" rel="noopener noreferrer" className={BTN}>
                    <Icon name="map" size={16} /> Show on a map
                  </a>
                )}
                {count > 0 && (
                  <Link href="/tools/exif-stripper" className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-body-sm bg-on-surface text-surface font-medium">
                    <Icon name="delete_sweep" size={16} /> Remove all metadata
                  </Link>
                )}
              </div>
            </div>
            {gps && <p className="mt-2 text-body-sm text-tx-faint">The map opens on OpenStreetMap, which then receives these coordinates.</p>}
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {EXIF_GROUPS.map(([group, fields]) => {
              const rows = fields.filter(([k]) => shown(k));
              if (!rows.length) return null;
              return (
                <section key={group} className={`${CARD} p-5`} aria-label={group}>
                  <h2 className="font-medium text-on-surface">{group}</h2>
                  <dl className="mt-3 space-y-2">
                    {rows.map(([k, label]) => (
                      <div key={k} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-3 border-b border-line pb-2 last:border-b-0">
                        <dt className="text-body-sm text-on-surface-variant">{label}</dt>
                        <dd className="text-body-sm text-on-surface break-words">{formatExifValue(k, tags[k])}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              );
            })}
          </div>

          {count > 0 ? (
            <details className={`${CARD} p-5`}>
              <summary className="cursor-pointer font-medium text-on-surface min-h-[32px] flex items-center">All {count} tags</summary>
              <div className="mt-3 flex justify-end">
                <CopyButton value={Object.entries(tags).map(([k, v]) => `${k}: ${formatExifValue(k, v)}`).join("\n")} className={BTN} iconSize={16} label="Copy all" />
              </div>
              <dl className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-x-6">
                {Object.entries(tags).map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)] gap-3 border-b border-line py-1.5">
                    <dt className="font-mono text-[12px] text-on-surface-variant break-all">{k}</dt>
                    <dd className="text-body-sm text-on-surface break-words">{formatExifValue(k, v)}</dd>
                  </div>
                ))}
              </dl>
            </details>
          ) : (
            <p className={`${CARD} p-5 text-body-md text-on-surface-variant`}>This image has no metadata. It's safe to share as it is.</p>
          )}
        </>
      )}
    </div>
  );
}
