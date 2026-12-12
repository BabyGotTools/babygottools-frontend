"use client";

/** Turn an image into text art, plain or coloured. */
import { useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import { BTN, BTN_PRIMARY, CARD, ColorField, ErrorNote, Select, Slider, Toggle, downloadBlob } from "../../design/components/ui";
import { CHARSETS, asciiHtml, toAscii } from "../ascii";
import { ImageDrop, SizeNote, baseName, useSingleImage } from "./shared";

export default function ImageToAscii() {
  const { img, error, load, sample, clear } = useSingleImage();
  const [cols, setCols] = useState(100);
  const [set, setSet] = useState("standard");
  const [custom, setCustom] = useState("");
  const [invert, setInvert] = useState(true);
  const [color, setColor] = useState(false);
  const [bg, setBg] = useState("#0b1020");
  const [font, setFont] = useState(8);

  const chars = set === "custom" ? custom || " #" : CHARSETS[set].chars;
  // Coloured art reads light-on-dark, so dense characters go on bright areas.
  const inv = color ? false : invert;
  const art = useMemo(() => (img ? toAscii(img.preview, cols, chars, inv) : null), [img, cols, chars, inv]);
  const text = art ? art.lines.join("\n") : "";
  const name = img ? baseName(img.name) : "ascii";

  return (
    <div className="space-y-5">
      {!img ? (
        <ImageDrop onFile={load} onSample={sample} />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SizeNote img={img} />
          <button type="button" className={BTN} onClick={clear}>
            <Icon name="swap_horiz" size={16} />
            Use another image
          </button>
        </div>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && art && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
            <Slider id="as-cols" label="Characters per line" value={cols} min={20} max={240} onChange={setCols} hint={`${art.lines.length} lines. Fewer characters suit chat apps; more show detail.`} />
            <Select id="as-set" label="Characters" value={set} onChange={setSet} options={[...Object.entries(CHARSETS).map(([value, c]) => ({ value, label: c.label })), { value: "custom", label: "My own characters" }]} />
            {set === "custom" && (
              <div>
                <label htmlFor="as-custom" className="block text-label-md font-medium text-on-surface mb-1.5">
                  From lightest to darkest
                </label>
                <input id="as-custom" className="w-full h-10 rounded-lg bg-surface-container-low px-3 font-mono text-body-md text-on-surface" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder=" .oO@" />
              </div>
            )}
            <Toggle id="as-color" label="Colour (saved as an HTML page)" checked={color} onChange={setColor} />
            {color ? <ColorField id="as-bg" label="Page background" value={bg} onChange={setBg} /> : <Toggle id="as-inv" label="Dark text on a light page" checked={invert} onChange={setInvert} />}
            <Slider id="as-font" label="Preview text size" value={font} min={4} max={16} suffix=" px" onChange={setFont} />
            <div className="flex flex-wrap gap-2">
              <CopyButton value={text} className={BTN} iconSize={16} label="Copy text" />
              <button type="button" className={BTN} onClick={() => downloadBlob(new Blob([text + "\n"], { type: "text/plain" }), `${name}-ascii.txt`)}>
                <Icon name="description" size={16} />
                Download .txt
              </button>
            </div>
            {color && (
              <button type="button" className={`${BTN_PRIMARY} h-11 w-full justify-center`} onClick={() => downloadBlob(new Blob([asciiHtml(art, bg, 8)], { type: "text/html" }), `${name}-ascii.html`)}>
                <Icon name="download" size={18} />
                Download coloured HTML
              </button>
            )}
          </section>
          <section className={`${CARD} p-3 sm:p-5 min-w-0`} aria-label="ASCII art">
            <pre
              tabIndex={0}
              aria-label="ASCII art preview"
              className={`overflow-auto max-h-[75vh] rounded-xl p-4 font-mono whitespace-pre ${color ? "" : inv ? "bg-white text-black" : "bg-black text-white"}`}
              style={{ fontSize: font, lineHeight: 1, ...(color ? { background: bg } : {}) }}
            >
              {color
                ? art.lines.map((line, y) => (
                    <span key={y}>
                      {[...line].map((ch, x) => (
                        <span key={x} style={{ color: art.colors[y][x] }}>
                          {ch}
                        </span>
                      ))}
                      {"\n"}
                    </span>
                  ))
                : text}
            </pre>
          </section>
        </div>
      )}
    </div>
  );
}
