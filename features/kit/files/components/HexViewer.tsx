"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, ErrorNote, Hint, INPUT, Label, Select, Toggle } from "../../design/components/ui";
import { asciiChar, findBytes, hex2, inspect, offsetLabel, parseHexBytes, parseOffset } from "../bytes";
import { detectType } from "../detect";
import { formatBytes } from "../folder";
import { FilesDrop, readBytes } from "./pick";

const ROW_H = 24;
const PER_ROW = 16;
const VIEW_ROWS = 20;

/** Every byte of a file in hex and ASCII, with search, go-to and a data inspector. */
export default function HexViewer() {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [sel, setSel] = useState(0);
  const [selLen, setSelLen] = useState(1);
  const [top, setTop] = useState(0);
  const [goto, setGoto] = useState("");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"text" | "hex">("text");
  const [ignoreCase, setIgnoreCase] = useState(true);
  const [little, setLittle] = useState(true);
  const [note, setNote] = useState("");
  const [lastHit, setLastHit] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement | null>(null);

  const open = async (f: File) => {
    setError(null);
    setNote("");
    try {
      const b = await readBytes(f);
      setFile(f);
      setBytes(b);
      setSel(0);
      setSelLen(1);
      setTop(0);
      if (scroller.current) scroller.current.scrollTop = 0;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const rows = bytes ? Math.ceil(bytes.length / PER_ROW) : 0;
  const first = Math.max(0, Math.floor(top / ROW_H) - 5);
  const last = Math.min(rows, Math.ceil((top + VIEW_ROWS * ROW_H) / ROW_H) + 5);

  const reveal = (offset: number) => {
    const el = scroller.current;
    if (!el) return;
    const y = Math.floor(offset / PER_ROW) * ROW_H;
    if (y < el.scrollTop || y > el.scrollTop + el.clientHeight - ROW_H) el.scrollTop = Math.max(0, y - ROW_H * 4);
  };

  const select = (offset: number, len = 1) => {
    if (!bytes) return;
    const o = Math.min(Math.max(0, offset), bytes.length - 1);
    setSel(o);
    setSelLen(len);
    reveal(o);
  };

  const go = () => {
    const o = parseOffset(goto);
    if (o === null || !bytes) return setNote("Type an offset like 1024 or 0x400.");
    if (o >= bytes.length) return setNote(`The file is only ${bytes.length.toLocaleString("en-US")} bytes long.`);
    setNote("");
    select(o);
  };

  const find = () => {
    if (!bytes || !query) return;
    const needle = mode === "hex" ? parseHexBytes(query) : new TextEncoder().encode(query);
    if (!needle) return setNote("Type whole hex bytes, like 50 4B 03 04.");
    // "Next" continues after the last match; a new search starts at the selected byte.
    const from = lastHit === sel ? sel + 1 : sel;
    const hit = findBytes(bytes, needle, from, mode === "text" && ignoreCase);
    if (hit < 0) return setNote("Not found.");
    setNote(`Found at 0x${hit.toString(16).toUpperCase()}${hit < from ? " (searched again from the start)" : ""}.`);
    setLastHit(hit);
    select(hit, needle.length);
  };

  // Keyboard: arrows move the selection, Page Up/Down a screen, Home/End the file.
  const onKey = (e: React.KeyboardEvent) => {
    if (!bytes) return;
    const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: PER_ROW, ArrowUp: -PER_ROW, PageDown: PER_ROW * VIEW_ROWS, PageUp: -PER_ROW * VIEW_ROWS };
    if (e.key in moves) select(sel + moves[e.key]);
    else if (e.key === "Home") select(0);
    else if (e.key === "End") select(bytes.length - 1);
    else return;
    e.preventDefault();
  };

  useEffect(() => {
    setNote("");
    setLastHit(-1);
  }, [query, mode]);

  const inSel = (i: number) => i >= sel && i < sel + selLen;
  const det = bytes ? detectType(bytes.subarray(0, 65536)) : null;

  return (
    <div className="space-y-5">
      <FilesDrop multiple={false} folders={false} onFiles={(f) => open(f[0].file)} icon="data_array" title={file?.name ?? "Drop any file to see its bytes"} subtitle={file ? `${formatBytes(file.size)} · ${det?.label ?? ""}` : "Read on this device. Large files work too, as long as your browser has the memory."} />
      {error && <ErrorNote>{error}</ErrorNote>}
      {bytes && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start">
          <section className={`${CARD} p-3 sm:p-5 space-y-3 min-w-0`} aria-label="Hex view">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
              <form className="flex items-end gap-2" onSubmit={(e) => (e.preventDefault(), go())}>
                <div className="flex-1 min-w-0">
                  <Label htmlFor="hx-goto">Go to offset</Label>
                  <input id="hx-goto" className={`${INPUT} font-mono`} placeholder="0x400 or 1024" value={goto} onChange={(e) => setGoto(e.target.value)} />
                </div>
                <button type="submit" className={`${BTN} h-11`}>Go</button>
              </form>
              <form className="flex items-end gap-2" onSubmit={(e) => (e.preventDefault(), find())}>
                <div className="w-24 shrink-0">
                  <Select id="hx-mode" label="Search" value={mode} onChange={(v) => setMode(v as typeof mode)} options={[{ value: "text", label: "Text" }, { value: "hex", label: "Hex" }]} />
                </div>
                <div className="flex-1 min-w-0">
                  <label htmlFor="hx-q" className="sr-only">Search for</label>
                  <input id="hx-q" className={`${INPUT} font-mono`} placeholder={mode === "hex" ? "50 4B 03 04" : "text to find"} value={query} onChange={(e) => setQuery(e.target.value)} />
                </div>
                <button type="submit" className={`${BTN} h-11`} disabled={!query}>
                  <Icon name="search" size={16} />
                  Next
                </button>
              </form>
            </div>
            {mode === "text" && <Toggle id="hx-ic" label="Ignore case (A–Z)" checked={ignoreCase} onChange={setIgnoreCase} />}
            {note && <p role="status" className="text-body-sm text-on-surface-variant">{note}</p>}
            <div
              ref={scroller}
              tabIndex={0}
              role="grid"
              aria-label={`Bytes of ${file?.name}. Use the arrow keys to move.`}
              onKeyDown={onKey}
              onScroll={(e) => setTop(e.currentTarget.scrollTop)}
              className="relative overflow-auto rounded-xl bg-surface-container-low font-mono text-[12px] text-on-surface focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ height: Math.min(rows, VIEW_ROWS) * ROW_H + 16 }}
            >
              <div style={{ height: rows * ROW_H + 16, minWidth: "76ch", position: "relative" }}>
                {Array.from({ length: last - first }, (_, k) => {
                  const r = first + k;
                  const start = r * PER_ROW;
                  return (
                    <div key={r} role="row" className="absolute left-0 right-0 flex items-center px-3 whitespace-pre" style={{ top: 8 + r * ROW_H, height: ROW_H }}>
                      <span className="text-tx-faint w-[10ch] shrink-0">{offsetLabel(start)}</span>
                      <span className="flex">
                        {Array.from({ length: PER_ROW }, (_, i) => {
                          const at = start + i;
                          if (at >= bytes.length) return <span key={i} className="w-[3ch]" />;
                          return (
                            <span key={i} role="gridcell" onClick={() => select(at)} className={`w-[3ch] text-center cursor-pointer rounded-sm ${i === 8 ? "ml-[1ch]" : ""} ${inSel(at) ? "bg-on-surface text-surface" : "hover:bg-surface-container-high"}`}>
                              {hex2(bytes[at])}
                            </span>
                          );
                        })}
                      </span>
                      <span className="ml-[2ch] text-on-surface-variant">
                        {Array.from({ length: Math.min(PER_ROW, bytes.length - start) }, (_, i) => (
                          <span key={i} onClick={() => select(start + i)} className={`cursor-pointer ${inSel(start + i) ? "bg-on-surface text-surface" : ""}`}>
                            {asciiChar(bytes[start + i])}
                          </span>
                        ))}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
            <Hint>
              Selected byte 0x{offsetLabel(sel, 1)} ({sel.toLocaleString("en-US")}) of {bytes.length.toLocaleString("en-US")}. Click a byte or use the arrow keys.
            </Hint>
          </section>

          <section className={`${CARD} p-5 space-y-3`} aria-label="Data inspector">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-body-lg font-medium text-on-surface">At 0x{offsetLabel(sel, 1)}</h3>
            </div>
            <Select id="hx-endian" label="Byte order" value={little ? "le" : "be"} onChange={(v) => setLittle(v === "le")} options={[{ value: "le", label: "Little-endian (Intel, most files)" }, { value: "be", label: "Big-endian (network, PNG, JPEG)" }]} />
            <dl className="divide-y divide-[var(--line)]">
              {inspect(bytes, sel, little).map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-3 py-1.5">
                  <dt className="text-label-md text-on-surface-variant shrink-0">{row.label}</dt>
                  <dd className="font-mono text-[12px] text-on-surface text-right break-all">{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}
    </div>
  );
}
