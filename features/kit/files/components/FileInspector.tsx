"use client";

import { useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import { BTN, CARD, ErrorNote, Hint } from "../../design/components/ui";
import { asciiChar, hex2, offsetLabel } from "../bytes";
import { detectType, entropy, extensionMismatch, extensionOf, type Detected } from "../detect";
import { formatBytes } from "../folder";
import { FilesDrop, fmtDate, readBytes } from "./pick";

interface Report {
  file: File;
  det: Detected;
  head: Uint8Array;
  entropy: number;
  hashes: { label: string; value: string }[];
  image?: string;
}

const toHex = (buf: ArrayBuffer | Uint8Array) => Array.from(buf instanceof Uint8Array ? buf : new Uint8Array(buf), hex2).join("");

function entropyNote(h: number): string {
  if (h > 7.5) return "Very random: compressed or encrypted data (normal for ZIP, JPEG, MP4…).";
  if (h > 6) return "Mixed: binary data with some structure.";
  if (h > 3.5) return "Low: typical of text or simple binary data.";
  return "Very low: mostly repeated bytes.";
}

/** Identify a file by its contents and show its signature, hashes and first bytes. */
export default function FileInspector() {
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inspect = async (file: File) => {
    setBusy(true);
    setError(null);
    setReport(null);
    try {
      const bytes = await readBytes(file);
      const det = detectType(bytes);
      const sample = bytes.length > 4 * 1024 * 1024 ? bytes.subarray(0, 4 * 1024 * 1024) : bytes;
      const { md5 } = await import("../../developer/engines");
      const [sha1, sha256] = await Promise.all([crypto.subtle.digest("SHA-1", bytes.slice().buffer), crypto.subtle.digest("SHA-256", bytes.slice().buffer)]);
      let image: string | undefined;
      if (det.category === "image" && ["image/png", "image/jpeg", "image/gif", "image/webp", "image/bmp", "image/avif", "image/svg+xml"].includes(det.mime)) {
        try {
          const bmp = await createImageBitmap(file);
          image = `${bmp.width} × ${bmp.height} px`;
          bmp.close();
        } catch {
          /* the browser can't decode it; keep the header's answer */
        }
      }
      setReport({
        file,
        det,
        head: bytes.subarray(0, 256),
        entropy: entropy(sample),
        hashes: [
          { label: "SHA-256", value: toHex(sha256) },
          { label: "SHA-1", value: toHex(sha1) },
          { label: "MD5", value: toHex(md5(bytes)) },
        ],
        image,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const r = report;
  const ext = r ? extensionOf(r.file.name) : "";
  const mismatch = r ? extensionMismatch(r.file.name, r.det) : false;

  return (
    <div className="space-y-5">
      <FilesDrop multiple={false} folders={false} onFiles={(f) => inspect(f[0].file)} icon="plagiarism" title={r?.file.name ?? (busy ? "Reading…" : "Drop any file to identify it")} subtitle="The file is read on this device. Its name is ignored when working out the type." />
      {error && <ErrorNote>{error}</ErrorNote>}
      {r && (
        <>
          <section className={`${CARD} p-5 space-y-3`} aria-label="File type">
            <p className="text-label-md text-on-surface-variant">What the contents say it is</p>
            <p className="text-headline-sm text-on-surface">{r.det.label}</p>
            <p className="text-body-md text-on-surface-variant">
              <span className="font-mono">{r.det.mime}</span>
              {r.det.ext.filter(Boolean).length > 0 && <> · usually .{r.det.ext.filter(Boolean).join(", .")}</>}
              {(r.image ?? r.det.details) && <> · {r.image ?? r.det.details}</>}
            </p>
            {mismatch && (
              <p role="alert" className="rounded-xl bg-error-container text-on-error-container px-4 py-3 text-body-md">
                <Icon name="warning" size={18} className="align-[-4px] mr-1.5" />
                The name ends in .{ext}, but the contents are a {r.det.label.replace(/^an? /i, "")}. The extension is wrong, or the file is disguised. Be careful opening files that don&apos;t match their name.
              </p>
            )}
            {!ext && r.det.ext.filter(Boolean).length > 0 && <Hint>The file has no extension. Adding .{r.det.ext[0]} would let your computer open it with the right app.</Hint>}
          </section>

          <section className={`${CARD} p-5`} aria-label="Details">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {[
                ["Name", r.file.name],
                ["Size", `${formatBytes(r.file.size)} (${r.file.size.toLocaleString("en-US")} bytes)`],
                ["Last modified", fmtDate(r.file.lastModified)],
                ["Type your browser reported", r.file.type || "(none; browsers guess from the extension)"],
                ["Kind", r.det.category === "unknown" ? "Unknown" : r.det.category[0].toUpperCase() + r.det.category.slice(1)],
                ["Entropy", `${r.entropy.toFixed(2)} bits per byte. ${entropyNote(r.entropy)}`],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-label-sm text-on-surface-variant">{k}</dt>
                  <dd className="text-body-md text-on-surface break-words">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className={`${CARD} p-5 space-y-2`} aria-label="Hashes">
            <h3 className="text-body-lg font-medium text-on-surface">Checksums</h3>
            {r.hashes.map((h) => (
              <div key={h.label} className="flex items-center gap-3">
                <span className="w-16 shrink-0 text-label-md text-on-surface-variant">{h.label}</span>
                <code className="min-w-0 flex-1 font-mono text-[12px] text-on-surface break-all">{h.value}</code>
                <CopyButton value={h.value} className={BTN} iconSize={16} label="Copy" />
              </div>
            ))}
            <Hint>Compare the SHA-256 with the one a download page publishes to check the file wasn&apos;t changed.</Hint>
          </section>

          <section className={`${CARD} p-5 space-y-2`} aria-label="First bytes">
            <h3 className="text-body-lg font-medium text-on-surface">First {r.head.length} bytes</h3>
            <div tabIndex={0} aria-label="Hex dump of the first bytes" className="overflow-x-auto rounded-xl bg-surface-container-low p-3 font-mono text-[12px] leading-6 text-on-surface">
              {Array.from({ length: Math.ceil(r.head.length / 16) }, (_, row) => {
                const chunk = r.head.subarray(row * 16, row * 16 + 16);
                return (
                  <div key={row} className="whitespace-pre">
                    <span className="text-tx-faint">{offsetLabel(row * 16)}  </span>
                    {Array.from(chunk, hex2).join(" ").padEnd(47, " ")}
                    <span className="text-on-surface-variant">  {Array.from(chunk, asciiChar).join("")}</span>
                  </div>
                );
              })}
            </div>
            <Hint>The bytes at the very start (the &ldquo;magic number&rdquo;) are what identify most formats. Open the Hex Viewer to see the whole file.</Hint>
          </section>
        </>
      )}
    </div>
  );
}
