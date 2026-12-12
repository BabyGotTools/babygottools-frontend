"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import { HASH_ALGOS, bytesToBase64, bytesToHex, digest, normaliseChecksum, type HashAlgo } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const INPUT =
  "w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
const CHIP = "h-9 px-3 rounded-full text-body-sm transition-colors";
const on = "bg-on-surface text-surface";
const off = "bg-surface-container hover:bg-surface-container-high text-on-surface";

const fmtSize = (n: number) => (n < 1024 ? `${n} bytes` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);

/** Hash text or a file with every algorithm at once, optionally as HMAC, and compare with a checksum. */
export default function HashGenerator() {
  const [source, setSource] = useState<"text" | "file">("text");
  const [text, setText] = useState("Hello, world!");
  const [file, setFile] = useState<File | null>(null);
  const [useKey, setUseKey] = useState(false);
  const [key, setKey] = useState("");
  const [format, setFormat] = useState<"hex" | "HEX" | "base64">("hex");
  const [expected, setExpected] = useState("");
  const [hashes, setHashes] = useState<Partial<Record<HashAlgo, Uint8Array>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useRef(0);

  useEffect(() => {
    const id = ++run.current;
    setError(null);
    (async () => {
      try {
        if (source === "file" && !file) return setHashes({});
        setBusy(true);
        const data = source === "file" ? new Uint8Array(await file!.arrayBuffer()) : new TextEncoder().encode(text);
        const k = useKey ? new TextEncoder().encode(key) : undefined;
        if (k && !k.length) {
          if (id === run.current) setHashes({});
          return;
        }
        const out: Partial<Record<HashAlgo, Uint8Array>> = {};
        for (const a of HASH_ALGOS) out[a] = await digest(a, data, k);
        if (id === run.current) setHashes(out);
      } catch (e) {
        if (id === run.current) setError((e as Error).message);
      } finally {
        if (id === run.current) setBusy(false);
      }
    })();
  }, [source, text, file, useKey, key]);

  const show = (b: Uint8Array) => (format === "base64" ? bytesToBase64(b) : format === "HEX" ? bytesToHex(b).toUpperCase() : bytesToHex(b));
  const want = expected.trim() ? normaliseChecksum(expected) : "";
  const match = want ? HASH_ALGOS.find((a) => hashes[a] && bytesToHex(hashes[a]!) === want) : undefined;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 items-start">
      <section className={`${CARD} p-5`} aria-label="Input">
        <div className="flex gap-2" role="group" aria-label="What to hash">
          {(["text", "file"] as const).map((s) => (
            <button key={s} type="button" onClick={() => setSource(s)} aria-pressed={source === s} className={`${CHIP} ${source === s ? on : off}`}>
              {s === "text" ? "Text" : "File"}
            </button>
          ))}
        </div>

        {source === "text" ? (
          <label className="mt-4 block">
            <span className="sr-only">Text to hash</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={7}
              spellCheck={false}
              className="w-full rounded-xl bg-surface-container-low p-3 font-mono text-[13px] text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none resize-y"
            />
          </label>
        ) : (
          <label
            className="mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line px-4 py-8 text-center cursor-pointer hover:bg-surface-container-low"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
            }}
          >
            <Icon name="upload_file" size={28} className="text-on-surface-variant" />
            <span className="text-body-md text-on-surface">{file ? file.name : "Choose a file or drop it here"}</span>
            <span className="text-body-sm text-on-surface-variant">{file ? fmtSize(file.size) : "It stays on your device"}</span>
            <input type="file" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        )}

        <label className="mt-4 flex items-center gap-2 cursor-pointer text-body-md text-on-surface">
          <input type="checkbox" checked={useKey} onChange={(e) => setUseKey(e.target.checked)} className="h-4 w-4 accent-[var(--c-primary)]" />
          Use a key (HMAC)
        </label>
        {useKey && (
          <label className="mt-2 block">
            <span className="sr-only">HMAC key</span>
            <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="Secret key" spellCheck={false} className={`${INPUT} font-mono`} />
          </label>
        )}

        <label className="mt-4 block">
          <span className="block text-label-md font-medium text-on-surface mb-1.5">Compare with a checksum</span>
          <input value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="Paste the hash from the download page" spellCheck={false} className={`${INPUT} font-mono`} />
        </label>
        {want && (
          <p role="status" className={`mt-2 rounded-xl px-3 py-2 text-body-sm ${match ? "bg-primary-container text-on-primary-container" : "bg-error-container text-on-error-container"}`}>
            {match ? `Match: this is the ${match}${useKey ? " HMAC" : ""} of your ${source}.` : "No match with any of these hashes. The file may be different, damaged, or hashed another way."}
          </p>
        )}
      </section>

      <section className={`${CARD} min-w-0`} aria-label="Hashes" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-line">
          <span className="font-medium text-on-surface">{useKey ? "HMAC" : "Hashes"}</span>
          <div className="flex gap-1.5" role="group" aria-label="Output format">
            {(["hex", "HEX", "base64"] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFormat(f)} aria-pressed={format === f} className={`${CHIP} !h-8 ${format === f ? on : off}`}>
                {f === "hex" ? "hex" : f === "HEX" ? "HEX" : "Base64"}
              </button>
            ))}
          </div>
        </div>
        {error && (
          <p role="alert" className="m-5 rounded-xl bg-error-container text-on-error-container px-3 py-2 text-body-sm">
            {error}
          </p>
        )}
        {busy && !Object.keys(hashes).length && <p className="px-5 py-6 text-body-md text-on-surface-variant">Hashing…</p>}
        {!busy && !Object.keys(hashes).length && !error && (
          <p className="px-5 py-6 text-body-md text-tx-faint">{source === "file" ? "Choose a file to hash." : useKey ? "Enter a key to get the HMAC." : "Type some text."}</p>
        )}
        <ul className="divide-y divide-line">
          {HASH_ALGOS.filter((a) => hashes[a]).map((a) => (
            <li key={a} className={`px-5 py-3 flex items-start gap-3 ${match === a ? "bg-primary-container/40" : ""}`}>
              <div className="min-w-0 flex-1">
                <p className="text-label-md text-on-surface-variant">
                  {a}
                  {(a === "MD5" || a === "SHA-1") && <span className="ml-2 text-tx-faint">only for matching old checksums</span>}
                </p>
                <p className="mt-0.5 font-mono text-[13px] text-on-surface break-all">{show(hashes[a]!)}</p>
              </div>
              <CopyButton value={show(hashes[a]!)} className="icon-btn !w-9 !h-9 shrink-0" iconSize={15} iconOnly title={`Copy ${a}`} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
