"use client";

/**
 * One page editor behind four tools: PDF Editor (draws into the page), Annotate (adds comments), Sign (signature,
 * text and date) and Redact (black boxes, then the pages are flattened to images so nothing is left underneath).
 * Items are positioned in points from the page's visible top-left corner; the overlay shows them at screen scale.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PdfTool } from "@/data/pdfToolTypes";
import Icon from "@/components/common/Icon";
import PdfWorkspaceGrid from "../../components/PdfWorkspaceGrid";
import PdfDropzone from "../../components/PdfDropzone";
import FileInspectorCard from "../../components/FileInspectorCard";
import ResultCard from "../../components/ResultCard";
import RunBar from "../../components/RunBar";
import { NumberField, SegmentedControl, SelectField, ToggleRow } from "../../components/PdfControls";
import { usePdfJob } from "../../components/usePdfJob";
import { baseNameOf } from "../../engines/convertShared";
import { getPdfjs } from "../../engines/pdfRender";
import { loadFontBytes } from "../../engines/pdfFonts";
import { getToolkit } from "../../engines/pdfStudio";
import * as ed from "../../engines/edit";
import { ColorInput, Notice, PANEL, PageStepper, TextField, useOnePdf } from "./shared";

/* ----------------------------------- fonts ----------------------------------- */

const FONT_FILE: Record<ed.EditFont, string> = { sans: "Arimo-Regular", "sans-bold": "Arimo-Bold", serif: "Tinos-Regular", "serif-italic": "Tinos-Italic", mono: "Cousine-Regular" };
const FONT_FAMILY: Record<ed.EditFont, string> = { sans: "bgt-sans", "sans-bold": "bgt-sans-bold", serif: "bgt-serif", "serif-italic": "bgt-serif-italic", mono: "bgt-mono" };
const FONT_OPTIONS: { value: ed.EditFont; label: string }[] = [
  { value: "sans", label: "Sans (Arimo)" },
  { value: "sans-bold", label: "Sans bold" },
  { value: "serif", label: "Serif (Tinos)" },
  { value: "serif-italic", label: "Serif italic" },
  { value: "mono", label: "Mono (Cousine)" },
];
const loadFont: ed.FontLoader = (f) => loadFontBytes(`/fonts/${FONT_FILE[f]}.ttf`);

let fontsReady: Promise<void> | null = null;
/** Load the same fonts the PDF will embed, so text on screen measures and looks like the output. */
function ensureFonts() {
  if (!fontsReady)
    fontsReady = Promise.all(
      (Object.keys(FONT_FILE) as ed.EditFont[]).map(async (f) => {
        const face = new FontFace(FONT_FAMILY[f], `url(/fonts/${FONT_FILE[f]}.ttf)`);
        document.fonts.add(await face.load());
      })
    ).then(() => undefined);
  return fontsReady;
}

let measurer: CanvasRenderingContext2D | null = null;
function measureText(t: ed.TextItem) {
  measurer ??= document.createElement("canvas").getContext("2d");
  if (!measurer) return { w: t.text.length * t.size * 0.55, h: t.text.split("\n").length * t.size * ed.LINE_HEIGHT };
  measurer.font = `${t.size}px ${FONT_FAMILY[t.font]}`;
  const lines = t.text.split("\n");
  return { w: Math.max(4, ...lines.map((l) => measurer!.measureText(l).width)), h: lines.length * t.size * ed.LINE_HEIGHT };
}

/* ----------------------------------- pdf.js ----------------------------------- */

function usePdfjs(bytes: Uint8Array | null) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [sizes, setSizes] = useState<{ w: number; h: number }[]>([]);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    let opened: PDFDocumentProxy | null = null;
    setDoc(null);
    setSizes([]);
    setErr(null);
    if (!bytes) return;
    (async () => {
      try {
        const pdfjs = await getPdfjs();
        opened = await pdfjs.getDocument({ data: bytes.slice() }).promise;
        const s: { w: number; h: number }[] = [];
        for (let i = 1; i <= opened.numPages; i++) {
          const vp = (await opened.getPage(i)).getViewport({ scale: 1 });
          s.push({ w: vp.width, h: vp.height });
        }
        if (on) {
          setDoc(opened);
          setSizes(s);
        } else opened.destroy();
      } catch (e) {
        if (on) setErr(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      on = false;
      opened?.destroy();
    };
  }, [bytes]);
  return { doc, sizes, err };
}

function PageImage({ doc, page, scale }: { doc: PDFDocumentProxy; page: number; scale: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let on = true;
    let task: { cancel(): void; promise: Promise<void> } | null = null;
    (async () => {
      const p = await doc.getPage(page + 1);
      const dpr = window.devicePixelRatio || 1;
      const vp = p.getViewport({ scale: scale * dpr });
      const c = ref.current;
      if (!on || !c) return;
      c.width = Math.floor(vp.width);
      c.height = Math.floor(vp.height);
      task = p.render({ canvasContext: c.getContext("2d")!, viewport: vp });
      await task.promise.catch(() => undefined);
    })();
    return () => {
      on = false;
      task?.cancel();
    };
  }, [doc, page, scale]);
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}

/* --------------------------------- signature pad --------------------------------- */

/** Crop a canvas to its non-transparent pixels and return PNG bytes with its size. */
async function trimToPng(c: HTMLCanvasElement): Promise<{ data: Uint8Array; w: number; h: number } | null> {
  const ctx = c.getContext("2d")!;
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return null;
  const pad = 4;
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1 + pad * 2;
  out.height = y1 - y0 + 1 + pad * 2;
  out.getContext("2d")!.drawImage(c, x0 - pad, y0 - pad, out.width, out.height, 0, 0, out.width, out.height);
  const blob = await new Promise<Blob | null>((r) => out.toBlob(r, "image/png"));
  return blob ? { data: new Uint8Array(await blob.arrayBuffer()), w: out.width, h: out.height } : null;
}

type PadMode = "draw" | "type" | "upload";
export interface Signature {
  data: Uint8Array;
  w: number;
  h: number;
  url: string;
}

function SignaturePad({ onDone, onCancel, title }: { onDone: (s: Signature) => void; onCancel: () => void; title: string }) {
  const [mode, setMode] = useState<PadMode>("draw");
  const [ink, setInk] = useState("#1a237e");
  const [name, setName] = useState("");
  const [font, setFont] = useState<ed.EditFont>("serif-italic");
  const [upload, setUpload] = useState<HTMLImageElement | null>(null);
  const [removeWhite, setRemoveWhite] = useState(true);
  const [empty, setEmpty] = useState(true);
  const pad = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);

  useEffect(() => {
    ensureFonts().catch(() => undefined);
  }, []);
  // Redraw typed or uploaded signatures into the pad.
  useEffect(() => {
    const c = pad.current;
    if (!c || mode === "draw") return;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    if (mode === "type") {
      ensureFonts().then(() => {
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.fillStyle = ink;
        let size = 96;
        ctx.font = `${size}px ${FONT_FAMILY[font]}`;
        while (size > 20 && ctx.measureText(name).width > c.width - 40) ctx.font = `${(size -= 4)}px ${FONT_FAMILY[font]}`;
        ctx.textBaseline = "middle";
        ctx.fillText(name, 20, c.height / 2);
        setEmpty(!name.trim());
      });
    } else if (upload) {
      const s = Math.min((c.width - 20) / upload.width, (c.height - 20) / upload.height, 1);
      ctx.drawImage(upload, (c.width - upload.width * s) / 2, (c.height - upload.height * s) / 2, upload.width * s, upload.height * s);
      if (removeWhite) {
        const d = ctx.getImageData(0, 0, c.width, c.height);
        for (let i = 0; i < d.data.length; i += 4) {
          const lum = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3;
          if (lum > 200) d.data[i + 3] = Math.max(0, Math.min(d.data[i + 3], (255 - lum) * 4.6));
        }
        ctx.putImageData(d, 0, 0);
      }
      setEmpty(false);
    } else setEmpty(true);
  }, [mode, name, font, ink, upload, removeWhite]);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * e.currentTarget.width, ((e.clientY - r.top) / r.height) * e.currentTarget.height];
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-xl rounded-2xl bg-surface-container-lowest p-space-md shadow-xl flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline-sm text-headline-sm font-bold text-on-surface">{title}</h2>
          <button type="button" onClick={onCancel} className="h-9 w-9 rounded-full inline-flex items-center justify-center hover:bg-surface-container-low" aria-label="Close">
            <Icon name="close" size={20} />
          </button>
        </div>
        <SegmentedControl<PadMode> columns={3} value={mode} onChange={(m) => { setMode(m); setEmpty(true); pad.current?.getContext("2d")?.clearRect(0, 0, 900, 300); }} options={[{ value: "draw", label: "Draw" }, { value: "type", label: "Type" }, { value: "upload", label: "Upload" }]} />
        {mode === "type" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Your name" value={name} onChange={setName} autoComplete="name" />
            <SelectField label="Style" value={font} onChange={(v) => setFont(v as ed.EditFont)} options={FONT_OPTIONS} />
          </div>
        )}
        {mode === "upload" && (
          <div className="flex flex-col gap-2">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="text-body-sm text-on-surface file:mr-3 file:rounded-full file:border-0 file:bg-surface-container-high file:px-3 file:py-1.5 file:text-on-surface"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const img = new Image();
                img.onload = () => setUpload(img);
                img.src = URL.createObjectURL(f);
              }}
            />
            <ToggleRow checked={removeWhite} onChange={setRemoveWhite} label="Make the white background transparent" hint="For a photo or scan of a signature on paper" />
          </div>
        )}
        <canvas
          ref={pad}
          width={900}
          height={300}
          className={`w-full rounded-xl bg-white ring-1 ring-outline-variant/60 ${mode === "draw" ? "cursor-crosshair touch-none" : ""}`}
          aria-label={mode === "draw" ? "Signature drawing area" : "Signature preview"}
          onPointerDown={(e) => {
            if (mode !== "draw") return;
            e.currentTarget.setPointerCapture(e.pointerId);
            last.current = pos(e);
          }}
          onPointerMove={(e) => {
            if (mode !== "draw" || !last.current) return;
            const ctx = e.currentTarget.getContext("2d")!;
            const p = pos(e);
            ctx.strokeStyle = ink;
            ctx.lineWidth = 5;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.beginPath();
            ctx.moveTo(...last.current);
            ctx.lineTo(...p);
            ctx.stroke();
            last.current = p;
            setEmpty(false);
          }}
          onPointerUp={() => (last.current = null)}
        />
        <div className="flex flex-wrap items-center gap-2">
          {mode !== "upload" && (
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Ink colour">
              {["#1a237e", "#000000", "#0d47a1"].map((c) => (
                <button key={c} type="button" role="radio" aria-checked={ink === c} aria-label={c === "#000000" ? "Black" : c === "#1a237e" ? "Dark blue" : "Blue"} onClick={() => setInk(c)} className={`h-7 w-7 rounded-full ring-offset-2 ${ink === c ? "ring-2 ring-primary" : ""}`} style={{ background: c }} />
              ))}
            </div>
          )}
          <span className="flex-1" />
          <button type="button" onClick={() => { pad.current?.getContext("2d")?.clearRect(0, 0, 900, 300); setEmpty(true); setName(""); setUpload(null); }} className="rounded-full bg-surface-container-low px-4 py-2 text-label-md text-on-surface hover:bg-surface-container">
            Clear
          </button>
          <button
            type="button"
            disabled={empty}
            onClick={async () => {
              const t = pad.current && (await trimToPng(pad.current));
              if (t) onDone({ ...t, url: URL.createObjectURL(new Blob([t.data.slice()], { type: "image/png" })) });
            }}
            className="rounded-full bg-primary px-5 py-2 text-label-md font-label-md text-on-primary disabled:opacity-40"
          >
            Use this
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------ editor ------------------------------------ */

type Tool = "select" | "text" | "image" | "signature" | "initials" | "date" | "draw" | "highlight" | "whiteout" | "box" | "note" | "redact";

const TOOL_META: Record<Tool, { label: string; icon: string; hint: string }> = {
  select: { label: "Select", icon: "arrow_selector_tool", hint: "Click an item to change it; drag to move it." },
  text: { label: "Text", icon: "title", hint: "Click on the page where the text should start." },
  image: { label: "Image", icon: "add_photo_alternate", hint: "Pick an image, then click on the page to place it." },
  signature: { label: "Signature", icon: "signature", hint: "Create your signature, then click where it goes." },
  initials: { label: "Initials", icon: "draw", hint: "Create your initials, then click where they go." },
  date: { label: "Date", icon: "calendar_today", hint: "Click where today's date should go." },
  draw: { label: "Draw", icon: "gesture", hint: "Draw freehand on the page." },
  highlight: { label: "Highlight", icon: "ink_highlighter", hint: "Drag over the text to highlight." },
  whiteout: { label: "White-out", icon: "ink_eraser", hint: "Drag over content to cover it with white. It stays in the file underneath: use Redact PDF to remove it." },
  box: { label: "Box", icon: "check_box_outline_blank", hint: "Drag to draw a box." },
  note: { label: "Note", icon: "sticky_note_2", hint: "Click to pin a note. Readers see it as a comment icon." },
  redact: { label: "Redact", icon: "format_strikethrough", hint: "Drag over anything that must be removed for good." },
};

type Mode = "edit" | "annotate" | "sign" | "redact";

const MODE: Record<Mode, { tools: Tool[]; action: string; icon: string; suffix: string; result: string }> = {
  edit: { tools: ["select", "text", "image", "signature", "draw", "highlight", "whiteout", "box"], action: "Save PDF", icon: "save", suffix: "edited", result: "Edited PDF" },
  annotate: { tools: ["select", "highlight", "note", "text", "draw", "box"], action: "Save Comments", icon: "rate_review", suffix: "annotated", result: "Annotated PDF" },
  sign: { tools: ["select", "signature", "initials", "text", "date"], action: "Sign PDF", icon: "signature", suffix: "signed", result: "Signed PDF" },
  redact: { tools: ["select", "redact"], action: "Redact PDF", icon: "format_strikethrough", suffix: "redacted", result: "Redacted PDF" },
};

const DEFAULT_COLOR: Partial<Record<Tool, string>> = { text: "#111111", date: "#111111", draw: "#1a237e", highlight: "#ffeb3b", whiteout: "#ffffff", box: "#e53935", note: "#ffcc00", redact: "#000000" };

let uid = 0;
const newId = () => `i${Date.now().toString(36)}${uid++}`;

interface Props {
  tool: PdfTool;
  mode: Mode;
  subtitle: string;
}

function Editor({ tool, mode, subtitle }: Props) {
  const pdf = useOnePdf();
  const { doc, sizes, err } = usePdfjs(pdf.bytes && !pdf.first?.encrypted ? pdf.bytes : null);
  const job = usePdfJob();
  const meta = MODE[mode];
  const [items, setItems] = useState<ed.EditItem[]>([]);
  const history = useRef<ed.EditItem[][]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [active, setActive] = useState<Tool>(meta.tools[1]);
  const [page, setPage] = useState(0);
  const [color, setColor] = useState<Record<string, string>>({});
  const [font, setFont] = useState<ed.EditFont>("sans");
  const [size, setSize] = useState(14);
  const [stroke, setStroke] = useState(2);
  const [author, setAuthor] = useState("");
  const [pending, setPending] = useState<{ data: Uint8Array; w: number; h: number; url: string } | null>(null);
  const [sig, setSig] = useState<Record<"signature" | "initials", Signature | null>>({ signature: null, initials: null });
  const [padFor, setPadFor] = useState<"signature" | "initials" | null>(null);
  const [drag, setDrag] = useState<{ kind: "new" | "move" | "resize"; start: [number, number]; id?: string; orig?: ed.EditItem } | null>(null);
  const [draft, setDraft] = useState<ed.EditItem | null>(null);
  const [output, setOutput] = useState<Uint8Array | null>(null);
  const [dpi, setDpi] = useState("200");
  const [strip, setStrip] = useState(true);
  const [query, setQuery] = useState("");
  const [wholeWords, setWholeWords] = useState(true);
  const [searchMsg, setSearchMsg] = useState<string | null>(null);
  const [width, setWidth] = useState(700);
  const stage = useRef<HTMLDivElement>(null);
  const textBox = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    ensureFonts().catch(() => undefined);
  }, []);
  useEffect(() => {
    setItems([]);
    history.current = [];
    setSelected(null);
    setPage(0);
  }, [pdf.bytes]);
  useEffect(() => setOutput(null), [items, author, dpi, strip]);
  useEffect(() => {
    const el = stage.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc]);

  const size0 = sizes[page] ?? { w: 612, h: 792 };
  const scale = Math.min(width / size0.w, 1.6, 900 / size0.h);
  const colorOf = (t: Tool) => color[t] ?? DEFAULT_COLOR[t] ?? "#111111";

  const commit = useCallback((next: ed.EditItem[] | ((x: ed.EditItem[]) => ed.EditItem[])) => {
    setItems((cur) => {
      history.current.push(cur);
      if (history.current.length > 100) history.current.shift();
      return typeof next === "function" ? next(cur) : next;
    });
  }, []);
  const undo = () => {
    const prev = history.current.pop();
    if (prev) setItems(prev);
  };
  const update = (id: string, patch: Partial<ed.EditItem>) => setItems((cur) => cur.map((it) => (it.id === id ? ({ ...it, ...patch } as ed.EditItem) : it)));
  const remove = (id: string) => {
    commit((cur) => cur.filter((it) => it.id !== id));
    setSelected(null);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.("input, textarea, select");
      if ((e.ctrlKey || e.metaKey) && e.key === "z" && !typing) {
        e.preventDefault();
        undo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selected && !typing) {
        e.preventDefault();
        remove(selected);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const pt = (e: React.PointerEvent): [number, number] => {
    const r = stage.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale];
  };

  const placeImage = (img: { data: Uint8Array; w: number; h: number }, x: number, y: number, widthPt: number) => {
    const w = Math.min(widthPt, size0.w - 20);
    const h = (img.h / img.w) * w;
    const it: ed.ImageItem = { id: newId(), kind: "image", page, x: Math.max(0, x - w / 2), y: Math.max(0, y - h / 2), w, h, data: img.data };
    commit((cur) => [...cur, it]);
    setSelected(it.id);
    return it;
  };

  const onDown = (e: React.PointerEvent) => {
    if (!doc || e.button > 0) return;
    const [x, y] = pt(e);
    const t = active;
    if (t === "select") return setSelected(null);
    if (t === "text" || t === "date") {
      const it: ed.TextItem = { id: newId(), kind: "text", page, x, y: y - size * 0.6, text: t === "date" ? new Date().toLocaleDateString() : "", size, color: colorOf(t), font };
      commit((cur) => [...cur, it]);
      setSelected(it.id);
      if (t === "text") setTimeout(() => textBox.current?.focus(), 30);
      setActive("select");
      return;
    }
    if (t === "note") {
      const it: ed.NoteItem = { id: newId(), kind: "note", page, x: x - 10, y: y - 10, text: "", color: colorOf(t) };
      commit((cur) => [...cur, it]);
      setSelected(it.id);
      setTimeout(() => textBox.current?.focus(), 30);
      setActive("select");
      return;
    }
    if (t === "image" && pending) {
      placeImage(pending, x, y, 200);
      setActive("select");
      return;
    }
    if (t === "signature" || t === "initials") {
      const s = sig[t];
      if (!s) return setPadFor(t);
      placeImage(s, x, y, t === "initials" ? 60 : 160);
      setActive("select");
      return;
    }
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    if (t === "draw") {
      setDraft({ id: newId(), kind: "ink", page, strokes: [[[x, y]]], color: colorOf(t), width: stroke });
      setDrag({ kind: "new", start: [x, y] });
    } else if (t === "highlight" || t === "whiteout" || t === "box" || t === "redact") {
      setDraft({ id: newId(), kind: "rect", page, x, y, w: 0, h: 0, style: t, color: colorOf(t), strokeWidth: stroke });
      setDrag({ kind: "new", start: [x, y] });
    }
  };

  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const [x, y] = pt(e);
    if (drag.kind === "new" && draft) {
      if (draft.kind === "ink") setDraft({ ...draft, strokes: [[...draft.strokes[0], [x, y]]] });
      else if (draft.kind === "rect") setDraft({ ...draft, x: Math.min(x, drag.start[0]), y: Math.min(y, drag.start[1]), w: Math.abs(x - drag.start[0]), h: Math.abs(y - drag.start[1]) });
    } else if (drag.kind === "move" && drag.orig && drag.id) {
      const moved = ed.moveItem(drag.orig, x - drag.start[0], y - drag.start[1]);
      setItems((cur) => cur.map((it) => (it.id === drag.id ? moved : it)));
    } else if (drag.kind === "resize" && drag.orig && drag.id && "w" in drag.orig) {
      const o = drag.orig;
      let w = Math.max(6, o.w + x - drag.start[0]);
      let h = Math.max(6, o.h + y - drag.start[1]);
      if (o.kind === "image") h = (o.h / o.w) * (w = Math.max(10, w));
      setItems((cur) => cur.map((it) => (it.id === drag.id ? ({ ...it, w, h } as ed.EditItem) : it)));
    }
  };

  const onUp = () => {
    if (drag?.kind === "new" && draft) {
      const ok = draft.kind === "ink" ? true : draft.kind === "rect" && draft.w > 3 && draft.h > 3;
      if (ok) commit((cur) => [...cur, draft]);
    }
    setDraft(null);
    setDrag(null);
  };

  const startMove = (e: React.PointerEvent, it: ed.EditItem, kind: "move" | "resize") => {
    if (active !== "select") return;
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    setSelected(it.id);
    history.current.push(items);
    setDrag({ kind, start: pt(e), id: it.id, orig: it });
  };

  /* -------- redaction search -------- */
  const findAndMark = async () => {
    if (!doc || !query.trim()) return;
    const pdfjs = await getPdfjs();
    const found: ed.RectItem[] = [];
    let slanted = 0;
    // Letter widths from a sans font place each match inside its line far better than equal-width letters.
    const ctx = document.createElement("canvas").getContext("2d");
    if (ctx) ctx.font = "100px Arial, Helvetica, sans-serif";
    const measure = ctx ? (t: string) => ctx.measureText(t).width : undefined;
    for (let i = 0; i < doc.numPages; i++) {
      const p = await doc.getPage(i + 1);
      const vp = p.getViewport({ scale: 1 });
      const runs: ed.TextRun[] = [];
      for (const it of (await p.getTextContent()).items) {
        if (!("str" in it) || !it.str) continue;
        const run = ed.textRunFrom(it.str, pdfjs.Util.transform(vp.transform, it.transform), it.width * vp.scale);
        if (run) runs.push(run);
        else if (ed.matchBoxes([{ str: it.str, x: 0, y: 0, w: 1, h: 1 }], query, wholeWords).length) slanted++;
      }
      for (const b of ed.matchBoxes(runs, query, wholeWords, measure)) found.push({ id: newId(), kind: "rect", page: i, ...b, style: "redact", color: "#000000", strokeWidth: 0 });
    }
    if (found.length) commit((cur) => [...cur, ...found]);
    const tilted = slanted ? ` ${slanted} match${slanted > 1 ? "es are" : " is"} on slanted text and could not be boxed: draw boxes over ${slanted > 1 ? "them" : "it"} by hand.` : "";
    setSearchMsg((found.length ? `Marked ${found.length} match${found.length > 1 ? "es" : ""} on ${new Set(found.map((f) => f.page)).size} page(s). Check each page before saving.` : "No matches. Scanned pages have no text to search: draw boxes by hand.") + tilted);
  };

  /* -------- save -------- */
  const run = () =>
    job.start(async (report) => {
      if (!pdf.bytes || !doc) throw new Error("Add a PDF first");
      const list = items.filter((it) => !(it.kind === "text" && !it.text.trim()));
      if (!list.length) throw new Error("Add something to the page first");
      if (mode === "annotate") {
        report({ phase: "rebuilding", percent: 40, message: "Adding comments…" });
        setOutput(await ed.addAnnotations(pdf.bytes, list, { author, loadFont }));
      } else if (mode === "redact") {
        const pages = new Map<number, { data: Uint8Array }>();
        const byPage = [...new Set(list.map((i) => i.page))].sort((a, b) => a - b);
        for (const [k, i] of byPage.entries()) {
          report({ phase: "rebuilding", percent: 10 + (80 * k) / byPage.length, message: `Flattening page ${i + 1}…` });
          const p = await doc.getPage(i + 1);
          const s = Number(dpi) / 72;
          const vp = p.getViewport({ scale: s });
          const c = document.createElement("canvas");
          c.width = Math.ceil(vp.width);
          c.height = Math.ceil(vp.height);
          const ctx = c.getContext("2d")!;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, c.width, c.height);
          await p.render({ canvasContext: ctx, viewport: vp, annotationMode: 1 }).promise;
          ctx.fillStyle = "#000000";
          for (const it of list) if (it.page === i && it.kind === "rect") ctx.fillRect(Math.floor(it.x * s), Math.floor(it.y * s), Math.ceil(it.w * s) + 1, Math.ceil(it.h * s) + 1);
          const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
          if (!blob) throw new Error("Couldn't render the page");
          pages.set(i, { data: new Uint8Array(await blob.arrayBuffer()) });
        }
        report({ phase: "rebuilding", percent: 92, message: "Removing what was under the boxes…" });
        const tk = await getToolkit();
        setOutput(await ed.rasterizePages(pdf.bytes, pages, { stripMetadata: strip, rewrite: (b) => tk.compress(b, { objectStreams: true }) }));
      } else {
        report({ phase: "rebuilding", percent: 40, message: "Saving changes…" });
        setOutput(await ed.applyEdits(pdf.bytes, list, loadFont));
      }
    });

  const sel = items.find((i) => i.id === selected) ?? null;
  const onPage = items.filter((i) => i.page === page);
  const shown = draft ? [...onPage, draft] : onPage;
  const count = items.length;

  const props: ReactNode = sel && (
    <div className="flex flex-col gap-3 rounded-lg bg-surface-container-low p-3">
      <div className="flex items-center justify-between">
        <span className="font-label-md text-label-md font-semibold text-on-surface">Selected: {sel.kind === "rect" ? TOOL_META[sel.style === "redact" ? "redact" : sel.style].label : sel.kind === "ink" ? "Drawing" : sel.kind === "image" ? "Image" : sel.kind === "note" ? "Note" : "Text"}</span>
        <button type="button" onClick={() => remove(sel.id)} className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-label-sm text-error hover:bg-error-container/30">
          <Icon name="delete" size={16} />
          Delete
        </button>
      </div>
      {(sel.kind === "text" || sel.kind === "note") && (
        <label className="flex flex-col gap-1">
          <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider font-semibold">{sel.kind === "note" ? "Comment" : "Text"}</span>
          <textarea ref={textBox} rows={3} value={sel.text} onChange={(e) => update(sel.id, { text: e.target.value })} className="rounded-md bg-surface-container-lowest px-2.5 py-1.5 text-body-sm text-on-surface shadow-sm focus:outline-none focus:ring-1 focus:ring-primary" placeholder={sel.kind === "note" ? "Type your comment" : "Type here"} />
        </label>
      )}
      {sel.kind === "text" && (
        <div className="grid gap-3 grid-cols-2">
          <SelectField label="Font" value={sel.font} onChange={(v) => update(sel.id, { font: v as ed.EditFont })} options={FONT_OPTIONS} />
          <NumberField label="Size" value={sel.size} min={4} max={200} suffix="pt" onChange={(v) => update(sel.id, { size: v })} />
        </div>
      )}
      {"color" in sel && !(sel.kind === "rect" && sel.style === "redact") && <ColorInput label="Colour" value={sel.color} onChange={(v) => update(sel.id, { color: v })} />}
      {sel.kind === "image" && <p className="text-label-sm text-on-surface-variant">Drag the corner handle to resize. The shape stays in proportion.</p>}
    </div>
  );

  return (
    <PdfWorkspaceGrid
      left={
        <>
          {!pdf.first && <PdfDropzone onFiles={(l) => pdf.addFiles(l)} acceptAttr={pdf.acceptAttr} meta={tool.dropzoneMeta} subtitle={subtitle} />}
          {pdf.notice && <Notice>{pdf.notice}</Notice>}
          {pdf.first && (
            <div className={PANEL}>
              <FileInspectorCard file={pdf.first} extra={<button type="button" onClick={() => pdf.clearFiles()} className="self-start rounded-full bg-surface-container-low px-3 py-1.5 text-label-sm font-label-sm text-on-surface hover:bg-surface-container">Open another</button>} />
              {pdf.first.encrypted && <Notice>This PDF is password-protected. Unlock it first with Unlock PDF.</Notice>}
              {err && <Notice>{err}</Notice>}
              {doc && (
                <>
                  <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="Tools">
                    {meta.tools.map((t) => (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={active === t}
                        onClick={() => {
                          setActive(t);
                          if ((t === "signature" || t === "initials") && !sig[t]) setPadFor(t);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-label-md font-label-md ${active === t ? "bg-primary text-on-primary" : "bg-surface-container-low text-on-surface hover:bg-surface-container"}`}
                      >
                        <Icon name={TOOL_META[t].icon} size={18} />
                        {TOOL_META[t].label}
                      </button>
                    ))}
                    <button type="button" onClick={undo} disabled={!history.current.length} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-label-md bg-surface-container-low text-on-surface hover:bg-surface-container disabled:opacity-40" aria-label="Undo">
                      <Icon name="undo" size={18} />
                    </button>
                  </div>
                  <p className="text-body-sm text-on-surface-variant">{TOOL_META[active].hint}</p>
                  {active === "image" && (
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      className="text-body-sm text-on-surface file:mr-3 file:rounded-full file:border-0 file:bg-surface-container-high file:px-3 file:py-1.5 file:text-on-surface"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (!f) return;
                        const bmp = await createImageBitmap(f);
                        setPending({ data: new Uint8Array(await f.arrayBuffer()), w: bmp.width, h: bmp.height, url: "" });
                        bmp.close();
                      }}
                    />
                  )}
                  {(active === "signature" || active === "initials") && sig[active] && (
                    <div className="flex items-center gap-3 rounded-lg bg-surface-container-low p-2">
                      <img src={sig[active]!.url} alt={`Your ${active}`} className="h-12 max-w-[60%] object-contain bg-white rounded" />
                      <button type="button" onClick={() => setPadFor(active as "signature" | "initials")} className="rounded-full bg-surface-container px-3 py-1.5 text-label-sm text-on-surface">Change</button>
                    </div>
                  )}
                  {(active === "text" || active === "date") && (
                    <div className="grid gap-3 grid-cols-2">
                      <SelectField label="Font" value={font} onChange={(v) => setFont(v as ed.EditFont)} options={FONT_OPTIONS} />
                      <NumberField label="Size" value={size} min={4} max={200} suffix="pt" onChange={setSize} />
                    </div>
                  )}
                  {(active === "draw" || active === "box") && <NumberField label="Line width" value={stroke} min={1} max={20} suffix="pt" onChange={setStroke} />}
                  {["text", "date", "draw", "highlight", "box", "note"].includes(active) && <ColorInput label="Colour" value={colorOf(active)} onChange={(v) => setColor((c) => ({ ...c, [active]: v }))} />}
                  {mode === "redact" && (
                    <div className="flex flex-col gap-2 rounded-lg bg-surface-container-low p-3">
                      <TextField label="Find and redact text" value={query} onChange={setQuery} placeholder="Name, number or word" />
                      <ToggleRow checked={wholeWords} onChange={setWholeWords} label="Whole words only" />
                      <button type="button" onClick={findAndMark} disabled={!query.trim()} className="self-start inline-flex items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-label-md text-on-surface hover:bg-surface-container-high disabled:opacity-40">
                        <Icon name="search" size={18} />
                        Mark every match
                      </button>
                      {searchMsg && <p className="text-body-sm text-on-surface-variant">{searchMsg}</p>}
                    </div>
                  )}
                  {props}
                  {mode === "annotate" && <TextField label="Your name (shown on comments)" value={author} onChange={setAuthor} autoComplete="name" />}
                  {mode === "redact" && (
                    <>
                      <SelectField label="Quality of redacted pages" value={dpi} onChange={setDpi} options={[{ value: "150", label: "150 DPI (smaller file)" }, { value: "200", label: "200 DPI" }, { value: "300", label: "300 DPI (print)" }]} />
                      <ToggleRow checked={strip} onChange={setStrip} label="Also remove title, author and other properties" />
                    </>
                  )}
                  <RunBar
                    actionLabel={meta.action}
                    actionIcon={meta.icon}
                    onRun={run}
                    disabled={!count}
                    running={job.running}
                    progress={job.state.progress}
                    message={job.state.message}
                    error={job.state.error}
                    onReset={() => {
                      setItems([]);
                      history.current = [];
                      setSelected(null);
                      job.reset();
                    }}
                    hint={mode === "redact" ? "Pages with redactions become images, so their text can't be selected or found any more. Pages without redactions stay as they were." : mode === "annotate" ? "Comments stay editable in Acrobat, Preview and Edge." : mode === "sign" ? "This is an electronic signature (an image of your signature), not a certificate-based digital signature." : "Changes are drawn onto the page. White-out only covers content; use Redact PDF to remove it."}
                  />
                  <p className="text-label-sm text-outline">{count} item{count === 1 ? "" : "s"} on {new Set(items.map((i) => i.page)).size} page(s). Delete removes the selected item; Ctrl+Z undoes.</p>
                </>
              )}
            </div>
          )}
        </>
      }
      right={
        <>
          {doc && (
            <div className={PANEL}>
              <div className="w-full">
                <div
                  ref={stage}
                  className={`relative mx-auto bg-white shadow ring-1 ring-outline-variant/40 touch-none select-none ${active === "select" ? "cursor-default" : "cursor-crosshair"}`}
                  style={{ width: size0.w * scale, height: size0.h * scale }}
                  onPointerDown={onDown}
                  onPointerMove={onMove}
                  onPointerUp={onUp}
                  onPointerCancel={onUp}
                >
                  <PageImage doc={doc} page={page} scale={scale} />
                  {shown.map((it) => (
                    <ItemView key={it.id} it={it} scale={scale} selected={it.id === selected} onDown={(e, k) => startMove(e, it, k)} />
                  ))}
                </div>
              </div>
              {doc.numPages > 1 && <PageStepper page={page} total={doc.numPages} onChange={(p) => { setPage(p); setSelected(null); }} />}
            </div>
          )}
          <ResultCard title={meta.result} fileName={`${pdf.first ? baseNameOf(pdf.first.name) : "document"}-${meta.suffix}.pdf`} bytes={output} downloadLabel="Download PDF" />
          {padFor && (
            <SignaturePad
              title={padFor === "initials" ? "Your initials" : "Your signature"}
              onCancel={() => setPadFor(null)}
              onDone={(s) => {
                setSig((x) => ({ ...x, [padFor]: s }));
                setPadFor(null);
                setActive(padFor);
              }}
            />
          )}
        </>
      }
    />
  );
}

function ItemView({ it, scale, selected, onDown }: { it: ed.EditItem; scale: number; selected: boolean; onDown: (e: React.PointerEvent, kind: "move" | "resize") => void }) {
  const b = ed.itemBounds(it, measureText);
  const ring = selected ? "outline outline-2 outline-offset-2 outline-primary" : "";
  const style = { left: b.x * scale, top: b.y * scale, width: b.w * scale, height: b.h * scale };
  const handle = selected && (it.kind === "rect" || it.kind === "image") && (
    <span onPointerDown={(e) => onDown(e, "resize")} className="absolute -right-2 -bottom-2 h-4 w-4 rounded-sm bg-primary cursor-nwse-resize" aria-hidden="true" />
  );
  if (it.kind === "ink") {
    return (
      <svg className="absolute inset-0 h-full w-full pointer-events-none overflow-visible" aria-hidden="true">
        {it.strokes.map((s, i) => (
          <polyline key={i} points={s.map(([x, y]) => `${x * scale},${y * scale}`).join(" ")} fill="none" stroke={it.color} strokeWidth={it.width * scale} strokeLinecap="round" strokeLinejoin="round" className="pointer-events-auto" onPointerDown={(e) => onDown(e, "move")} />
        ))}
        {selected && <rect x={b.x * scale} y={b.y * scale} width={b.w * scale} height={b.h * scale} fill="none" stroke="var(--c-primary)" strokeDasharray="4 3" />}
      </svg>
    );
  }
  if (it.kind === "rect") {
    const fill = it.style === "box" ? "transparent" : it.color;
    return (
      <div onPointerDown={(e) => onDown(e, "move")} className={`absolute ${ring}`} style={{ ...style, background: fill, opacity: it.style === "highlight" ? 0.4 : 1, mixBlendMode: it.style === "highlight" ? "multiply" : undefined, border: it.style === "box" ? `${it.strokeWidth * scale}px solid ${it.color}` : it.style === "whiteout" ? "1px dashed rgb(0 0 0 / 0.15)" : undefined }}>
        {handle}
      </div>
    );
  }
  if (it.kind === "image") {
    return (
      <div onPointerDown={(e) => onDown(e, "move")} className={`absolute ${ring}`} style={style}>
        <ImageBlob data={it.data} />
        {handle}
      </div>
    );
  }
  if (it.kind === "note") {
    return (
      <div onPointerDown={(e) => onDown(e, "move")} className={`absolute flex items-center justify-center rounded ${ring}`} style={{ ...style, background: it.color }} title={it.text}>
        <Icon name="chat_bubble" size={Math.max(12, 14 * scale)} className="text-black/70" />
      </div>
    );
  }
  return (
    <div onPointerDown={(e) => onDown(e, "move")} className={`absolute whitespace-pre ${ring} ${it.text ? "" : "bg-primary/10"}`} style={{ ...style, fontFamily: FONT_FAMILY[it.font], fontSize: it.size * scale, lineHeight: ed.LINE_HEIGHT, color: it.color }}>
      {it.text || " "}
    </div>
  );
}

function ImageBlob({ data }: { data: Uint8Array }) {
  const url = useMemo(() => URL.createObjectURL(new Blob([data.slice()])), [data]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <img src={url} alt="" draggable={false} className="h-full w-full pointer-events-none" />;
}

export const PdfEditor = ({ tool }: { tool: PdfTool }) => <Editor tool={tool} mode="edit" subtitle="Add text, images, your signature, drawings and highlights to any page, then save a new PDF." />;
export const AnnotatePdf = ({ tool }: { tool: PdfTool }) => <Editor tool={tool} mode="annotate" subtitle="Highlight, comment and draw on a PDF. Comments stay editable in any PDF reader." />;
export const SignPdf = ({ tool }: { tool: PdfTool }) => <Editor tool={tool} mode="sign" subtitle="Draw, type or upload your signature and place it on the page, with the date if you need it." />;
export const RedactPdf = ({ tool }: { tool: PdfTool }) => <Editor tool={tool} mode="redact" subtitle="Black out names, numbers or whole areas. What's under the boxes is removed from the file, not just hidden." />;

