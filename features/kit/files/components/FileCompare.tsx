"use client";

import { useEffect, useState } from "react";
import { CARD, ErrorNote, Hint } from "../../design/components/ui";
import { compareBytes, contextRows, hex2, offsetLabel, type Difference } from "../bytes";
import { formatBytes } from "../folder";
import { FilesDrop, readBytes, sha256Hex } from "./pick";

interface Side {
  file: File;
  bytes: Uint8Array;
  hash: string;
}

function HexRows({ label, bytes, other, rows }: { label: string; bytes: Uint8Array; other: Uint8Array; rows: number[] }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-label-md font-medium text-on-surface">{label}</p>
      <div className="overflow-x-auto rounded-xl bg-surface-container-low p-3 font-mono text-[12px] leading-6 text-on-surface">
        {rows.map((start) => (
          <div key={start} className="whitespace-nowrap">
            <span className="text-tx-faint mr-3">{offsetLabel(start)}</span>
            {Array.from({ length: 16 }, (_, i) => {
              const at = start + i;
              if (at >= bytes.length) return <span key={i} className="inline-block w-[2.4ch]" />;
              const diff = at >= other.length || bytes[at] !== other[at];
              return (
                <span key={i} className={`inline-block w-[2.4ch] ${diff ? "bg-error-container text-on-error-container rounded-sm" : ""}`}>
                  {hex2(bytes[at])}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Check whether two files are byte-for-byte identical, and where they differ. */
export default function FileCompare() {
  const [a, setA] = useState<Side | null>(null);
  const [b, setB] = useState<Side | null>(null);
  const [diff, setDiff] = useState<Difference | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = (set: (s: Side) => void) => async (file: File) => {
    setError(null);
    try {
      const bytes = await readBytes(file);
      set({ file, bytes, hash: await sha256Hex(bytes) });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => {
    setDiff(a && b ? compareBytes(a.bytes, b.bytes) : null);
  }, [a, b]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <FilesDrop multiple={false} folders={false} onFiles={(f) => load(setA)(f[0].file)} icon="looks_one" title={a?.file.name ?? "First file"} subtitle={a ? formatBytes(a.file.size) : "Drop or choose a file"} />
        <FilesDrop multiple={false} folders={false} onFiles={(f) => load(setB)(f[0].file)} icon="looks_two" title={b?.file.name ?? "Second file"} subtitle={b ? formatBytes(b.file.size) : "Drop or choose a file"} />
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {a && b && diff && (
        <section className={`${CARD} p-5 space-y-4`} aria-label="Result" aria-live="polite">
          <p className={`text-headline-sm ${diff.identical ? "text-on-surface" : "text-error"}`}>{diff.identical ? "Identical" : "Different"}</p>
          <p className="text-body-md text-on-surface">
            {diff.identical
              ? `Every one of the ${diff.sizeA.toLocaleString("en-US")} bytes matches, so the files are exact copies, whatever their names or dates.`
              : diff.sizeA !== diff.sizeB && diff.differing === 0
                ? `The files match for the first ${Math.min(diff.sizeA, diff.sizeB).toLocaleString("en-US")} bytes, then the ${diff.sizeA > diff.sizeB ? "first" : "second"} file continues for ${Math.abs(diff.sizeA - diff.sizeB).toLocaleString("en-US")} more bytes.`
                : `${diff.differing.toLocaleString("en-US")} byte${diff.differing === 1 ? "" : "s"} differ${diff.sizeA !== diff.sizeB ? ", and the sizes differ" : ""}. The first difference is at byte ${diff.first.toLocaleString("en-US")} (0x${diff.first.toString(16).toUpperCase()}).`}
          </p>
          <dl className="grid gap-3 sm:grid-cols-2">
            {[a, b].map((s, i) => (
              <div key={i} className="rounded-xl bg-surface-container-low px-3 py-2 min-w-0">
                <dt className="text-label-sm text-on-surface-variant">{i === 0 ? "First" : "Second"} file · {s.file.size.toLocaleString("en-US")} bytes</dt>
                <dd className="font-mono text-[12px] text-on-surface break-all">SHA-256 {s.hash}</dd>
              </div>
            ))}
          </dl>
          {!diff.identical && (
            <>
              <div className="grid gap-4 lg:grid-cols-2">
                <HexRows label="First file around the first difference" bytes={a.bytes} other={b.bytes} rows={contextRows(diff.first, a.bytes.length)} />
                <HexRows label="Second file" bytes={b.bytes} other={a.bytes} rows={contextRows(diff.first, b.bytes.length)} />
              </div>
              {diff.ranges.length > 1 && (
                <div>
                  <p className="text-label-md font-medium text-on-surface mb-1">Where they differ</p>
                  <ul className="flex flex-wrap gap-1.5 font-mono text-[12px] text-on-surface">
                    {diff.ranges.slice(0, 60).map(([s, e]) => (
                      <li key={s} className="rounded-md bg-surface-container-low px-2 py-0.5">
                        {s === e ? `0x${s.toString(16)}` : `0x${s.toString(16)}–0x${e.toString(16)}`}
                      </li>
                    ))}
                  </ul>
                  {diff.ranges.length > 60 && <Hint>And {diff.ranges.length - 60}{diff.ranges.length >= 200 ? "+" : ""} more places.</Hint>}
                </div>
              )}
            </>
          )}
        </section>
      )}
      {!(a && b) && <Hint>Use this to confirm a download, backup or copy is exact. For text files, a text diff shows the changed lines instead.</Hint>}
    </div>
  );
}
