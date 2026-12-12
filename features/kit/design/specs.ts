/** Workspace specs for the kit Design tools, keyed by slug. Loaded only on Design tool pages. */
import type { FormResult, ToolSpec } from "../types";
import {
  fmt,
  toPx,
  fromPx,
  len,
  type LengthUnit,
  viewportPx,
  VIEWPORTS,
  type ViewportUnit,
  clampFor,
  SCALE_RATIOS,
  typeScale,
  tokens,
  type TokenFormat,
  spacingScale,
  type SpacingMethod,
  snap,
  type SnapMode,
  numbersIn,
  PHI,
  parseColor,
  toHex,
  rgbString,
  rgbLegacy,
  hslString,
  hsvString,
  hwbString,
  oklchString,
  oklabString,
  labString,
  cmykString,
  nearestNamed,
  wcag,
  ratioText,
  fixContrast,
  harmony,
  HARMONY_LABELS,
  type Harmony,
  colorScale,
  tintsAndShades,
  contrastRatio,
  mixOklab,
  type RGBA,
  boxShadow,
  radiusShorthand,
  glassCss,
  neumorphismCss,
  type NeuShape,
  buttonCss,
  type ButtonStyle,
  neoBrutalCss,
  textShadow,
  type TextShadowStyle,
  blobRadius,
  colorOr,
  textOn,
  parseStops,
  gradientCss,
  type GradientType,
  type Interp,
  meshPoints,
  meshCss,
  patternCss,
  PATTERN_LABELS,
  type PatternKind,
  PAIRINGS,
  googleFontsUrl,
  cleanFamily,
  optimizeSvg,
  SAMPLE_SVG,
} from "./engines";

/** Shared: a plain "please enter…" result for missing or invalid input. */
const need = (what: string): FormResult => ({ note: `Enter ${what} to see the result.` });
const n = (v: unknown) => (v === "" || v === undefined ? NaN : Number(v));
/** A preview page colour that sets off a surface: a little darker, or lighter for dark surfaces. */
const mixBg = (surface: RGBA): RGBA => (luminanceOf(surface) > 0.5 ? mixOklab(surface, { r: 100, g: 116, b: 139, a: 1 }, 0.12) : mixOklab(surface, { r: 255, g: 255, b: 255, a: 1 }, 0.1));
const luminanceOf = (c: RGBA) => (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const FORMAT_FIELD = {
  id: "format",
  label: "Output",
  type: "select" as const,
  default: "css",
  options: [
    { value: "css", label: "CSS custom properties" },
    { value: "tailwind", label: "Tailwind v4 @theme" },
    { value: "scss", label: "SCSS variables" },
    { value: "json", label: "JSON (design tokens)" },
  ],
};
const ROOT_FIELD = { id: "root", label: "Root font size", type: "number" as const, default: 16, min: 1, max: 100, suffix: "px", hint: "Browsers default to 16 px." };

const UNITS: { value: LengthUnit; label: string }[] = [
  { value: "px", label: "px (pixels)" },
  { value: "rem", label: "rem (root em)" },
  { value: "em", label: "em (parent font size)" },
  { value: "pt", label: "pt (points)" },
  { value: "%", label: "% (of parent font size)" },
];

export const SPECS: Record<string, ToolSpec> = {
  /* ---------------- batch 1: units & type ---------------- */
  "px-to-rem": {
    kind: "form",
    fields: [
      { id: "value", label: "Value", type: "number", default: 24, step: 0.25 },
      { id: "unit", label: "From", type: "select", default: "px", options: UNITS },
      ROOT_FIELD,
      { id: "parent", label: "Parent font size", type: "number", default: 16, min: 1, max: 200, suffix: "px", hint: "Only used for em and %." },
    ],
    compute: (v) => {
      const value = n(v.value);
      const root = n(v.root);
      const parent = n(v.parent);
      if (!Number.isFinite(value)) return need("a value");
      if (!(root > 0) || !(parent > 0)) return { note: "The font sizes must be above 0.", error: true };
      const ctx = { root, parent };
      const from = v.unit as LengthUnit;
      const px = toPx(value, from, ctx);
      const row = (u: LengthUnit, label: string) => ({ label, value: len(fromPx(px, u, ctx), u), primary: from === "px" ? u === "rem" : u === "px" });
      return {
        results: [row("px", "Pixels"), row("rem", "rem"), row("em", "em"), row("pt", "Points"), row("%", "Percent")].sort((a, b) => Number(b.primary) - Number(a.primary)),
        table: {
          caption: `Common sizes at a ${fmt(root)} px root`,
          columns: ["px", "rem", "pt"],
          rows: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 80, 96].map((p) => [`${p}px`, len(p / root, "rem"), len((p * 72) / 96, "pt", 2)]),
        },
      };
    },
  },

  "spacing-calculator": {
    kind: "form",
    fields: [
      { id: "base", label: "Base unit", type: "number", default: 4, min: 1, max: 64, suffix: "px", hint: "4 or 8 px are the usual choices." },
      {
        id: "method",
        label: "Scale",
        type: "select",
        default: "tshirt",
        options: [
          { value: "tshirt", label: "T-shirt sizes (xs … 3xl)" },
          { value: "linear", label: "Multiples (0, 1, 2, 3…)" },
          { value: "geometric", label: "Geometric (× ratio)" },
          { value: "fibonacci", label: "Fibonacci (1, 2, 3, 5, 8…)" },
        ],
      },
      { id: "steps", label: "Steps", type: "number", default: 10, min: 1, max: 30 },
      { id: "ratio", label: "Ratio", type: "number", default: 1.5, min: 1.05, max: 4, step: 0.05, hint: "Only for the geometric scale." },
      ROOT_FIELD,
      { id: "unit", label: "Values in", type: "select", default: "rem", options: [{ value: "rem", label: "rem" }, { value: "px", label: "px" }] },
      FORMAT_FIELD,
      { id: "prefix", label: "Token prefix", type: "text", default: "space" },
    ],
    compute: (v) => {
      const base = n(v.base);
      const root = n(v.root);
      if (!(base > 0)) return need("a base unit above 0");
      if (!(root > 0)) return { note: "The root font size must be above 0.", error: true };
      const scale = spacingScale(base, v.method as SpacingMethod, n(v.steps) || 1, n(v.ratio) || 1.5);
      const val = (px: number) => (v.unit === "px" ? len(px, "px", 2) : len(px / root, "rem"));
      const prefix = String(v.prefix).trim().replace(/[^a-zA-Z0-9_-]/g, "-");
      const shown = scale.filter((s) => s.px > 0);
      const max = Math.max(...shown.map((s) => s.px), 1);
      return {
        table: { caption: `${scale.length} steps`, columns: ["Token", "px", "rem"], rows: scale.map((s) => [prefix ? `${prefix}-${s.name}` : s.name, fmt(s.px, 2), len(s.px / root, "rem")]) },
        code: { label: "Tokens", text: tokens(prefix, scale.map((s) => ({ name: s.name, value: val(s.px) })), v.format as TokenFormat) },
        preview: {
          height: Math.min(460, 40 + shown.length * 26),
          html: `<div class="list">${shown
            .map((s) => `<div class="row"><span class="k">${esc(s.name)}</span><span class="bar" style="width:${(s.px / max) * 100}%"></span><span class="v">${fmt(s.px, 2)}px</span></div>`)
            .join("")}</div>`,
          css: ".list{width:100%;display:grid;gap:8px;font:12px/1.2 ui-monospace,Menlo,monospace;color:#3f3f46}.row{display:grid;grid-template-columns:3.5rem 1fr 4.5rem;align-items:center;gap:10px}.bar{display:block;height:12px;min-width:2px;border-radius:3px;background:#6366f1}.v{text-align:right}",
        },
      };
    },
  },

  "viewport-calculator": {
    kind: "form",
    fields: [
      { id: "value", label: "Value", type: "number", default: 50, step: 0.5 },
      {
        id: "unit",
        label: "Unit",
        type: "select",
        default: "vw",
        options: [
          { value: "vw", label: "vw (viewport width)" },
          { value: "vh", label: "vh (viewport height)" },
          { value: "vmin", label: "vmin (smaller side)" },
          { value: "vmax", label: "vmax (larger side)" },
          { value: "px", label: "px (convert to viewport units)" },
        ],
      },
      { id: "device", label: "Screen", type: "select", default: "desktop", options: [...VIEWPORTS.map((d) => ({ value: d.id, label: d.label })), { value: "custom", label: "Custom size (below)" }] },
      { id: "w", label: "Viewport width", type: "number", default: 1440, min: 1, suffix: "px", hint: "Used when Screen is Custom." },
      { id: "h", label: "Viewport height", type: "number", default: 900, min: 1, suffix: "px", hint: "Used when Screen is Custom." },
    ],
    compute: (v) => {
      const value = n(v.value);
      if (!Number.isFinite(value)) return need("a value");
      const dev = VIEWPORTS.find((d) => d.id === v.device);
      const w = dev ? dev.w : n(v.w);
      const h = dev ? dev.h : n(v.h);
      if (!(w > 0) || !(h > 0)) return need("a viewport width and height above 0");
      const units: ViewportUnit[] = ["vw", "vh", "vmin", "vmax"];
      if (v.unit === "px") {
        return {
          results: units.map((u, i) => ({ label: u, value: len((value / viewportPx(1, u, w, h)) * 1, u, 3), primary: i === 0 })),
          note: `On a ${w} × ${h} px viewport.`,
          table: {
            caption: `${fmt(value, 2)} px on common screens`,
            columns: ["Screen", "vw", "vh"],
            rows: VIEWPORTS.map((d) => [d.label, len(value / viewportPx(1, "vw", d.w, d.h), "vw", 2), len(value / viewportPx(1, "vh", d.w, d.h), "vh", 2)]),
          },
        };
      }
      const unit = v.unit as ViewportUnit;
      const px = viewportPx(value, unit, w, h);
      return {
        results: [
          { label: "Pixels", value: len(px, "px", 2), primary: true, hint: `${fmt(value, 2)}${unit} on a ${w} × ${h} px viewport` },
          ...units.filter((u) => u !== unit).map((u) => ({ label: `Same size in ${u}`, value: len(px / viewportPx(1, u, w, h), u, 3) })),
        ],
        table: {
          caption: `${fmt(value, 2)}${unit} on common screens`,
          columns: ["Screen", "Pixels"],
          rows: VIEWPORTS.map((d) => [d.label, len(viewportPx(value, unit, d.w, d.h), "px", 1)]),
        },
        note: unit === "vh" ? "On phones, 100vh includes the area under the browser's toolbar. Use svh (toolbar shown) or dvh (follows the toolbar) for full-height sections." : undefined,
      };
    },
  },

  "clamp-generator": {
    kind: "form",
    fields: [
      {
        id: "property",
        label: "Use for",
        type: "select",
        default: "font-size",
        options: [
          { value: "font-size", label: "Font size" },
          { value: "padding", label: "Padding" },
          { value: "margin", label: "Margin" },
          { value: "gap", label: "Gap" },
          { value: "width", label: "Width" },
          { value: "", label: "Any property (value only)" },
        ],
      },
      { id: "selector", label: "Selector", type: "text", default: "h1" },
      { id: "minSize", label: "Smallest size", type: "number", default: 32, min: 0, suffix: "px" },
      { id: "maxSize", label: "Largest size", type: "number", default: 56, min: 0, suffix: "px" },
      { id: "minVw", label: "From viewport width", type: "number", default: 375, min: 0, suffix: "px" },
      { id: "maxVw", label: "To viewport width", type: "number", default: 1280, min: 1, suffix: "px" },
      ROOT_FIELD,
      { id: "unit", label: "Output unit", type: "select", default: "rem", options: [{ value: "rem", label: "rem (recommended)" }, { value: "px", label: "px" }] },
    ],
    compute: (v) => {
      const minSize = n(v.minSize);
      const maxSize = n(v.maxSize);
      const minVw = n(v.minVw);
      const maxVw = n(v.maxVw);
      const root = n(v.root);
      if (![minSize, maxSize, minVw, maxVw, root].every(Number.isFinite)) return need("every size");
      let c;
      try {
        c = clampFor({ minSize, maxSize, minVw, maxVw, root, unit: v.unit as "rem" | "px" });
      } catch (e) {
        return { note: (e as Error).message, error: true };
      }
      const prop = String(v.property);
      const sel = String(v.selector).trim() || ".fluid";
      const code = prop ? `${sel} {\n  ${prop}: ${c.css};\n}` : c.css;
      const points = [320, 375, 768, 1024, 1280, 1440, 1920];
      const notes: string[] = [];
      if (prop === "font-size" && Math.max(minSize, maxSize) > 2.5 * Math.min(minSize, maxSize))
        notes.push("The largest size is more than 2.5 × the smallest. When people zoom in, viewport-based text grows less than they expect, which can fail WCAG 1.4.4 (Resize text). Narrow the range.");
      if (v.unit === "px") notes.push("A px clamp ignores the browser's font-size setting. Use rem for text.");
      const sample = (px: number) => `<div class="s"><span class="k">${fmt(px, 1)}px</span><span style="font-size:${px}px">Aa Fluid</span></div>`;
      return {
        results: [
          { label: "clamp()", value: c.css, primary: true },
          { label: "Preferred value", value: c.preferred, hint: "Used between the two viewport widths." },
          { label: "Growth", value: `${fmt(c.slopeVw, 3)} px per 100 px of width` },
        ],
        code: { label: "CSS", text: code },
        note: notes.join(" ") || undefined,
        table: { caption: "Size at common viewport widths", columns: ["Viewport", "Size"], rows: points.map((p) => [`${p}px`, len(c.at(p), "px", 2)]) },
        ...(prop === "font-size" && Math.max(minSize, maxSize) <= 200
          ? {
              preview: {
                height: Math.min(420, 80 + minSize + maxSize),
                html: `<div class="w">${sample(c.at(minVw))}${sample(c.at(maxVw))}</div>`,
                css: ".w{width:100%;display:grid;gap:12px;color:#18181b}.s{display:flex;align-items:baseline;gap:14px;line-height:1.1;white-space:nowrap;overflow:hidden}.k{flex:none;width:4.5rem;font:12px ui-monospace,Menlo,monospace;color:#52525b}",
              },
            }
          : {}),
      };
    },
  },

  "type-scale": {
    kind: "form",
    fields: [
      { id: "base", label: "Base size", type: "number", default: 16, min: 1, max: 100, suffix: "px" },
      { id: "ratio", label: "Ratio", type: "select", default: "1.25", options: [...SCALE_RATIOS, { value: "custom", label: "Custom (below)" }] },
      { id: "custom", label: "Custom ratio", type: "number", default: 1.3, min: 1.01, max: 3, step: 0.01, hint: "Used when Ratio is Custom." },
      { id: "up", label: "Steps up", type: "number", default: 5, min: 0, max: 10 },
      { id: "down", label: "Steps down", type: "number", default: 2, min: 0, max: 5 },
      {
        id: "naming",
        label: "Names",
        type: "select",
        default: "tshirt",
        options: [
          { value: "tshirt", label: "sm, base, lg, xl…" },
          { value: "heading", label: "small, body, h6 … h1" },
          { value: "step", label: "step--1, step-0, step-1…" },
        ],
      },
      ROOT_FIELD,
      { id: "unit", label: "Values in", type: "select", default: "rem", options: [{ value: "rem", label: "rem" }, { value: "px", label: "px" }] },
      FORMAT_FIELD,
      { id: "prefix", label: "Token prefix", type: "text", default: "text" },
      { id: "sample", label: "Preview text", type: "text", default: "The quick brown fox" },
    ],
    compute: (v) => {
      const base = n(v.base);
      const root = n(v.root);
      const ratio = v.ratio === "custom" ? n(v.custom) : n(v.ratio);
      if (!(base > 0)) return need("a base size above 0");
      if (!(ratio > 1)) return { note: "The ratio must be above 1.", error: true };
      if (!(root > 0)) return { note: "The root font size must be above 0.", error: true };
      const steps = typeScale(base, ratio, Math.max(0, Math.round(n(v.up) || 0)), Math.max(0, Math.round(n(v.down) || 0)), v.naming as "tshirt" | "heading" | "step");
      const val = (px: number) => (v.unit === "px" ? len(px, "px", 2) : len(px / root, "rem"));
      const prefix = String(v.prefix).trim().replace(/[^a-zA-Z0-9_-]/g, "-");
      const sample = esc(String(v.sample) || "Aa");
      return {
        table: { caption: `Ratio ${fmt(ratio, 3)} from ${fmt(base, 2)} px`, columns: ["Name", "Step", "px", "rem"], rows: steps.map((s) => [s.name, String(s.step), fmt(s.px, 2), len(s.px / root, "rem")]) },
        code: { label: "Tokens", text: tokens(prefix, steps.map((s) => ({ name: s.name, value: val(s.px) })), v.format as TokenFormat) },
        preview: {
          height: Math.min(560, 40 + steps.reduce((a, s) => a + Math.min(s.px, 160) * 1.25 + 10, 0)),
          html: `<div class="w">${steps.map((s) => `<div class="r"><span class="k">${esc(s.name)} · ${fmt(s.px, 1)}px</span><span class="t" style="font-size:${Math.min(s.px, 160)}px">${sample}</span></div>`).join("")}</div>`,
          css: "body{place-items:start}.w{width:100%;display:grid;gap:10px;color:#18181b}.r{display:grid;grid-template-columns:7.5rem minmax(0,1fr);align-items:baseline;gap:12px}.k{font:12px ui-monospace,Menlo,monospace;color:#52525b}.t{line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
        },
      };
    },
  },

  "golden-ratio": {
    kind: "form",
    fields: [
      { id: "value", label: "Size", type: "number", default: 960, min: 0, suffix: "px", hint: "A page width, a font size, any length." },
      ROOT_FIELD,
    ],
    compute: (v) => {
      const x = n(v.value);
      const root = n(v.root) || 16;
      if (!(x > 0)) return need("a size above 0");
      const big = x / PHI;
      const small = x - big;
      return {
        results: [
          { label: "Larger part", value: len(big, "px", 2), primary: true, hint: `${fmt(x, 2)} ÷ φ` },
          { label: "Smaller part", value: len(small, "px", 2), primary: true, hint: `${fmt(x, 2)} ÷ φ²` },
          { label: "Next size up", value: len(x * PHI, "px", 2), hint: `${fmt(x, 2)} × φ` },
          { label: "Two sizes up", value: len(x * PHI * PHI, "px", 2), hint: `${fmt(x, 2)} × φ²` },
          { label: "φ (phi)", value: fmt(PHI, 6) },
        ],
        table: {
          caption: "Golden sequence from your size",
          columns: ["Step", "px", "rem"],
          rows: [4, 3, 2, 1, 0, -1, -2, -3, -4].map((k) => [k === 0 ? "0 (your size)" : k > 0 ? `+${k}` : String(k), fmt(x * PHI ** k, 2), len((x * PHI ** k) / root, "rem")]),
        },
        code: {
          label: "Two-column layout CSS",
          text: `.layout {\n  display: grid;\n  grid-template-columns: ${fmt(PHI, 3)}fr 1fr; /* ${fmt(big, 1)}px + ${fmt(small, 1)}px at ${fmt(x, 0)}px */\n  max-width: ${len(x, "px", 2)};\n}`,
        },
        preview: {
          height: 220,
          html: `<div class="g"><div class="a">${fmt(big, 1)}px</div><div class="b">${fmt(small, 1)}px</div></div>`,
          css: ".g{width:100%;max-width:560px;aspect-ratio:1.618/1;display:grid;grid-template-columns:1.618fr 1fr;gap:4px;font:12px ui-monospace,Menlo,monospace}.a,.b{display:grid;place-items:center;border-radius:6px}.a{background:#c7d2fe;color:#1e1b4b}.b{background:#fde68a;color:#422006}",
        },
      };
    },
  },

  "grid-calculator": {
    kind: "form",
    fields: [
      { id: "values", label: "Sizes", type: "textarea", default: "13, 22, 37, 50, 61, 90, 129", rows: 3, placeholder: "Any sizes in px, separated by commas or spaces", hint: "Paste numbers from a design file; units are ignored." },
      { id: "grid", label: "Grid", type: "number", default: 8, min: 1, max: 100, suffix: "px", hint: "4 gives you half steps." },
      { id: "mode", label: "Round", type: "select", default: "nearest", options: [{ value: "nearest", label: "To the nearest step" }, { value: "up", label: "Up" }, { value: "down", label: "Down" }] },
      ROOT_FIELD,
    ],
    compute: (v) => {
      const grid = n(v.grid);
      const root = n(v.root) || 16;
      if (!(grid > 0)) return need("a grid size above 0");
      const nums = numbersIn(String(v.values));
      if (!nums.length) return need("one or more sizes");
      const rows = nums.map((x) => {
        const s = snap(x, grid, v.mode as SnapMode);
        const d = s - x;
        return { x, s, d };
      });
      const on = rows.filter((r) => Math.abs(r.d) < 1e-9).length;
      return {
        results: [
          { label: "Snapped", value: rows.map((r) => fmt(r.s, 2)).join(", "), primary: true },
          { label: "Already on the grid", value: `${on} of ${rows.length}` },
          { label: "Largest change", value: len(Math.max(...rows.map((r) => Math.abs(r.d))), "px", 2) },
        ],
        table: { caption: `${fmt(grid, 2)} px grid`, columns: ["Size", "Snapped", "Change", "rem", "Units"], rows: rows.map((r) => [fmt(r.x, 2), fmt(r.s, 2), r.d === 0 ? "–" : `${r.d > 0 ? "+" : ""}${fmt(r.d, 2)}`, len(r.s / root, "rem"), `${fmt(r.s / grid, 2)} × ${fmt(grid, 2)}`]) },
        code: { label: "Snapped sizes", text: rows.map((r) => `${len(r.s, "px", 2)} /* ${len(r.s / root, "rem")} */`).join("\n") },
      };
    },
  },
  /* ---------------- batch 2: colour ---------------- */
  "color-tools": {
    kind: "form",
    fields: [{ id: "color", label: "Colour", type: "colorText", default: "#3b82f6", hint: "Type any CSS colour (hex, rgb(), hsl(), oklch(), a name) or use the picker." }],
    compute: (v) => {
      let c: RGBA;
      try {
        c = parseColor(String(v.color));
      } catch (e) {
        return { note: (e as Error).message, error: true };
      }
      const name = nearestNamed(c);
      const white = { r: 255, g: 255, b: 255, a: 1 };
      const black = { r: 0, g: 0, b: 0, a: 1 };
      return {
        results: [
          { label: "HEX", value: toHex(c), primary: true },
          { label: "RGB", value: rgbString(c), hint: rgbLegacy(c) },
          { label: "HSL", value: hslString(c) },
          { label: "HSV / HSB", value: hsvString(c) },
          { label: "HWB", value: hwbString(c) },
          { label: "OKLCH", value: oklchString(c) },
          { label: "OKLab", value: oklabString(c) },
          { label: "CIE Lab", value: labString(c) },
          { label: "CMYK", value: cmykString(c), hint: "Naive conversion; print shops use a colour profile." },
          { label: name.exact ? "CSS name" : "Closest CSS name", value: name.name },
          { label: "On white text", value: ratioText(contrastRatio(c, white)) },
          { label: "On black text", value: ratioText(contrastRatio(c, black)) },
        ],
        swatches: [
          { color: toHex(c), label: "Your colour", value: toHex(c) },
          ...(() => {
            const { tints, shades } = tintsAndShades(c, 2);
            return [...tints.map((t, i) => ({ color: toHex(t), label: `Lighter ${i + 1}` })), ...shades.map((t, i) => ({ color: toHex(t), label: `Darker ${i + 1}` }))];
          })(),
        ],
        note: c.a < 1 ? `This colour is ${Math.round(c.a * 100)}% opaque; the contrast figures assume it sits on that background.` : undefined,
      };
    },
  },

  "contrast-checker": {
    kind: "form",
    swap: ["fg", "bg"],
    fields: [
      { id: "fg", label: "Text colour", type: "colorText", default: "#6b7280" },
      { id: "bg", label: "Background", type: "colorText", default: "#ffffff" },
      { id: "size", label: "Preview text size", type: "number", default: 16, min: 8, max: 72, suffix: "px", slider: true },
      { id: "bold", label: "Bold preview text", type: "toggle", default: false },
    ],
    compute: (v) => {
      let fg: RGBA;
      let bg: RGBA;
      try {
        fg = parseColor(String(v.fg));
        bg = parseColor(String(v.bg));
      } catch (e) {
        return { note: (e as Error).message, error: true };
      }
      if (bg.a < 1) bg = { ...bg, a: 1 };
      const w = wcag(fg, bg);
      const mark = (ok: boolean) => (ok ? "Pass" : "Fail");
      const size = n(v.size) || 16;
      const bold = Boolean(v.bold);
      const large = size >= 24 || (bold && size >= 18.66);
      const fixes: { label: string; color: string }[] = [];
      for (const [label, t] of [["AA (4.5:1)", 4.5], ["AAA (7:1)", 7]] as const) {
        if (w.ratio >= t) continue;
        const f = fixContrast(fg, bg, t);
        if (f) fixes.push({ label: `Nearest text colour for ${label}`, color: toHex(f) });
      }
      const verdict = large ? (w.largeAAA ? "AAA" : w.largeAA ? "AA" : "Fail") : w.normalAAA ? "AAA" : w.normalAA ? "AA" : "Fail";
      return {
        results: [
          { label: "Contrast ratio", value: ratioText(w.ratio), primary: true, hint: `Your preview text (${fmt(size, 1)} px${bold ? " bold" : ""}) counts as ${large ? "large" : "normal"} text: ${verdict === "Fail" ? "fails WCAG" : `passes WCAG ${verdict}`}.` },
          { label: "Normal text, AA (4.5:1)", value: mark(w.normalAA) },
          { label: "Normal text, AAA (7:1)", value: mark(w.normalAAA) },
          { label: "Large text, AA (3:1)", value: mark(w.largeAA) },
          { label: "Large text, AAA (4.5:1)", value: mark(w.largeAAA) },
          { label: "Icons and borders (3:1)", value: mark(w.ui), hint: "WCAG 1.4.11 non-text contrast" },
        ],
        preview: {
          height: 230,
          bg: toHex(bg),
          html: `<div class="p"><p class="t">The quick brown fox jumps over the lazy dog.</p><p class="l">Large heading</p><span class="b">Button</span></div>`,
          css: `.p{color:${rgbString(fg)};width:100%;max-width:560px}.t{margin:0 0 12px;font-size:${size}px;font-weight:${bold ? 700 : 400};line-height:1.45}.l{margin:0 0 16px;font-size:28px;font-weight:700}.b{display:inline-block;padding:8px 16px;border:2px solid currentColor;border-radius:8px;font-size:15px}`,
        },
        swatches: fixes.length ? fixes.map((f) => ({ color: f.color, label: f.label, value: f.color })) : undefined,
        note:
          fg.a < 1
            ? "The text colour is translucent, so it was blended with the background before measuring."
            : fixes.length
              ? "Click a suggested colour to copy it. Each keeps your hue and changes only the lightness."
              : undefined,
      };
    },
  },

  "palette-generator": {
    kind: "form",
    fields: [
      { id: "color", label: "Base colour", type: "colorText", default: "#3b82f6" },
      {
        id: "mode",
        label: "Palette",
        type: "select",
        default: "scale",
        options: [
          { value: "scale", label: "Full scale (50–950)" },
          { value: "tints", label: "Tints and shades" },
          ...(Object.keys(HARMONY_LABELS) as Harmony[]).map((k) => ({ value: k, label: HARMONY_LABELS[k] })),
        ],
      },
      { id: "steps", label: "Tints and shades per side", type: "number", default: 4, min: 1, max: 10, hint: "Only for tints and shades." },
      { id: "name", label: "Colour name", type: "text", default: "brand" },
      FORMAT_FIELD,
      { id: "space", label: "Values as", type: "select", default: "hex", options: [{ value: "hex", label: "HEX" }, { value: "oklch", label: "OKLCH" }, { value: "rgb", label: "RGB" }, { value: "hsl", label: "HSL" }] },
    ],
    compute: (v) => {
      let base: RGBA;
      try {
        base = parseColor(String(v.color));
      } catch (e) {
        return { note: (e as Error).message, error: true };
      }
      base = { ...base, a: 1 };
      const mode = String(v.mode);
      let items: { name: string; color: RGBA; label: string }[];
      if (mode === "scale") items = colorScale(base).map((s) => ({ name: String(s.step), color: s.color, label: s.isBase ? `${s.step} (your colour)` : String(s.step) }));
      else if (mode === "tints") {
        const { tints, shades } = tintsAndShades(base, n(v.steps) || 4);
        items = [
          ...tints.reverse().map((c, i) => ({ name: `tint-${tints.length - i}`, color: c, label: `Tint ${tints.length - i}` })),
          { name: "base", color: base, label: "Your colour" },
          ...shades.map((c, i) => ({ name: `shade-${i + 1}`, color: c, label: `Shade ${i + 1}` })),
        ];
      } else items = harmony(base, mode as Harmony).map((c, i) => ({ name: String(i + 1), color: c, label: toHex(c) === toHex(base) ? "Your colour" : `Colour ${i + 1}` }));
      const fmtC = (c: RGBA) => (v.space === "oklch" ? oklchString(c) : v.space === "rgb" ? rgbString(c) : v.space === "hsl" ? hslString(c) : toHex(c));
      const prefix = String(v.name).trim().replace(/[^a-zA-Z0-9_-]/g, "-") || "color";
      const white = { r: 255, g: 255, b: 255, a: 1 };
      const black = { r: 0, g: 0, b: 0, a: 1 };
      return {
        swatches: items.map((i) => ({ color: toHex(i.color), label: i.label, value: fmtC(i.color) })),
        code: { label: "Tokens", text: tokens(prefix, items.map((i) => ({ name: i.name, value: fmtC(i.color) })), v.format as TokenFormat) },
        table: {
          caption: "Text contrast for each colour",
          columns: ["Name", "HEX", "White text", "Black text"],
          rows: items.map((i) => {
            const wr = contrastRatio(white, i.color);
            const br = contrastRatio(black, i.color);
            const tag = (r: number) => `${ratioText(r)} ${r >= 4.5 ? "✓" : ""}`.trim();
            return [`${prefix}-${i.name}`, toHex(i.color), tag(wr), tag(br)];
          }),
        },
        note: mode !== "scale" && mode !== "tints" ? "Hues are rotated in OKLCH, so the colours keep a similar lightness and strength." : undefined,
      };
    },
  },

  "color-blindness-simulator": { kind: "component", component: "ColorBlindness" },

  /* ---------------- batch 3: CSS effects ---------------- */
  "css-shadow": {
    kind: "form",
    fields: [
      { id: "x", label: "Horizontal offset", type: "number", default: 0, min: -100, max: 100, suffix: "px", slider: true },
      { id: "y", label: "Vertical offset", type: "number", default: 16, min: -100, max: 100, suffix: "px", slider: true },
      { id: "blur", label: "Blur", type: "number", default: 32, min: 0, max: 200, suffix: "px", slider: true },
      { id: "spread", label: "Spread", type: "number", default: -8, min: -50, max: 50, suffix: "px", slider: true },
      { id: "opacity", label: "Opacity", type: "number", default: 18, min: 0, max: 100, suffix: "%", slider: true },
      { id: "layers", label: "Layers", type: "number", default: 3, min: 1, max: 8, slider: true, hint: "More layers give a softer, more natural shadow." },
      { id: "color", label: "Shadow colour", type: "colorText", default: "#0f172a" },
      { id: "surface", label: "Box colour", type: "colorText", default: "#ffffff" },
      { id: "radius", label: "Corner radius", type: "number", default: 16, min: 0, max: 100, suffix: "px", slider: true },
      { id: "inset", label: "Inner shadow (inset)", type: "toggle", default: false },
    ],
    compute: (v) => {
      let color: RGBA;
      try {
        color = parseColor(String(v.color));
      } catch (e) {
        return { note: (e as Error).message, error: true };
      }
      const surface = colorOr(v.surface, "#ffffff");
      const shadow = boxShadow({ x: n(v.x) || 0, y: n(v.y) || 0, blur: Math.max(0, n(v.blur) || 0), spread: n(v.spread) || 0, color, opacity: (n(v.opacity) || 0) / 100, layers: n(v.layers) || 1, inset: Boolean(v.inset) });
      const css = `.card {\n  background: ${toHex(surface)};\n  border-radius: ${fmt(n(v.radius) || 0)}px;\n  box-shadow: ${shadow};\n}`;
      return {
        preview: { height: 300, bg: toHex(mixBg(surface)), html: `<div class="card"></div>`, css: `${css}.card{width:min(240px,70%);aspect-ratio:4/3}` },
        code: { label: "CSS", text: css },
      };
    },
  },

  "border-radius": {
    kind: "form",
    fields: [
      { id: "tl", label: "Top left", type: "number", default: 24, min: 0, max: 200, slider: true },
      { id: "tr", label: "Top right", type: "number", default: 24, min: 0, max: 200, slider: true },
      { id: "br", label: "Bottom right", type: "number", default: 24, min: 0, max: 200, slider: true },
      { id: "bl", label: "Bottom left", type: "number", default: 24, min: 0, max: 200, slider: true },
      { id: "unit", label: "Unit", type: "select", default: "px", options: [{ value: "px", label: "px" }, { value: "%", label: "% (of the box size)" }, { value: "rem", label: "rem (÷ 16)" }] },
      { id: "w", label: "Preview width", type: "number", default: 240, min: 40, max: 480, suffix: "px" },
      { id: "h", label: "Preview height", type: "number", default: 160, min: 40, max: 320, suffix: "px" },
      { id: "color", label: "Fill", type: "colorText", default: "#6366f1" },
    ],
    compute: (v) => {
      const unit = String(v.unit);
      const one = (x: unknown) => {
        const num = Math.max(0, n(x) || 0);
        if (num === 0) return "0";
        return unit === "rem" ? `${fmt(num / 16, 4)}rem` : `${fmt(num, 2)}${unit}`;
      };
      const r = radiusShorthand(one(v.tl), one(v.tr), one(v.br), one(v.bl));
      const fill = colorOr(v.color, "#6366f1");
      const w = Math.min(480, Math.max(40, n(v.w) || 240));
      const h = Math.min(320, Math.max(40, n(v.h) || 160));
      return {
        results: [{ label: "border-radius", value: r, primary: true }],
        code: { label: "CSS", text: `border-radius: ${r};` },
        preview: { height: Math.max(220, h + 60), html: `<div class="b"></div>`, css: `.b{width:${w}px;max-width:90%;height:${h}px;background:${toHex(fill)};border-radius:${r}}` },
        note: unit === "%" ? "Percentages are of the box's width (horizontal) and height (vertical), so a non-square box gets elliptical corners." : undefined,
      };
    },
  },

  "glassmorphism-generator": {
    kind: "form",
    fields: [
      { id: "blur", label: "Blur", type: "number", default: 16, min: 0, max: 60, suffix: "px", slider: true },
      { id: "alpha", label: "Transparency", type: "number", default: 20, min: 0, max: 100, suffix: "%", slider: true, hint: "How much of the tint covers the background." },
      { id: "saturate", label: "Saturation", type: "number", default: 160, min: 50, max: 250, suffix: "%", slider: true },
      { id: "border", label: "Border opacity", type: "number", default: 35, min: 0, max: 100, suffix: "%", slider: true },
      { id: "radius", label: "Corner radius", type: "number", default: 20, min: 0, max: 60, suffix: "px", slider: true },
      { id: "tint", label: "Tint", type: "colorText", default: "#ffffff" },
      { id: "scene", label: "Background", type: "select", default: "blobs", options: [{ value: "blobs", label: "Colour blobs" }, { value: "gradient", label: "Gradient" }, { value: "dark", label: "Dark with lights" }] },
    ],
    compute: (v) => {
      const tint = colorOr(v.tint, "#ffffff");
      const body = glassCss({ tint, alpha: (n(v.alpha) || 0) / 100, blur: Math.max(0, n(v.blur) || 0), saturate: n(v.saturate) || 100, border: (n(v.border) || 0) / 100, radius: n(v.radius) || 0 });
      const scenes: Record<string, string> = {
        blobs: "radial-gradient(circle at 20% 30%,#f472b6 0 18%,transparent 19%),radial-gradient(circle at 78% 70%,#38bdf8 0 22%,transparent 23%),radial-gradient(circle at 70% 20%,#facc15 0 12%,transparent 13%),#e0e7ff",
        gradient: "linear-gradient(135deg,#8b5cf6,#ec4899 50%,#f59e0b)",
        dark: "radial-gradient(circle at 25% 35%,#22d3ee 0 14%,transparent 30%),radial-gradient(circle at 75% 65%,#a855f7 0 16%,transparent 34%),#0b1020",
      };
      const fg = toHex(textOn(mixOklab(tint, v.scene === "dark" ? parseColor("#0b1020") : parseColor("#e0e7ff"), 1 - (n(v.alpha) || 0) / 100)));
      return {
        preview: {
          height: 320,
          bg: scenes[String(v.scene)] ?? scenes.blobs,
          html: `<div class="glass"><strong>Frosted glass</strong><span>Content behind this card is blurred.</span></div>`,
          css: `.glass{${body.replace(/\n\s*/g, "")}width:min(300px,80%);padding:24px;display:grid;gap:6px;color:${fg};font-size:15px}.glass strong{font-size:20px}`,
        },
        code: { label: "CSS", text: `.glass {\n  ${body}\n}` },
        note: "backdrop-filter blurs whatever is behind the element, so the effect needs a colourful or busy background to show. Keep text contrast in mind: check it over the lightest and darkest parts of your background.",
      };
    },
  },

  "neumorphism-generator": {
    kind: "form",
    fields: [
      { id: "base", label: "Surface colour", type: "colorText", default: "#e0e5ec", hint: "The page background must be this colour too." },
      { id: "shape", label: "Shape", type: "select", default: "flat", options: [{ value: "flat", label: "Flat" }, { value: "concave", label: "Concave" }, { value: "convex", label: "Convex" }, { value: "pressed", label: "Pressed (inset)" }] },
      { id: "size", label: "Preview size", type: "number", default: 200, min: 60, max: 300, suffix: "px", slider: true },
      { id: "distance", label: "Distance", type: "number", default: 12, min: 2, max: 50, suffix: "px", slider: true },
      { id: "blur", label: "Blur", type: "number", default: 24, min: 0, max: 100, suffix: "px", slider: true },
      { id: "intensity", label: "Intensity", type: "number", default: 15, min: 1, max: 50, suffix: "%", slider: true },
      { id: "radius", label: "Corner radius", type: "number", default: 32, min: 0, max: 150, suffix: "px", slider: true },
    ],
    compute: (v) => {
      let base: RGBA;
      try {
        base = { ...parseColor(String(v.base)), a: 1 };
      } catch (e) {
        return { note: (e as Error).message, error: true };
      }
      const body = neumorphismCss({ base, distance: n(v.distance) || 0, blur: n(v.blur) || 0, intensity: (n(v.intensity) || 15) / 100, radius: n(v.radius) || 0, shape: v.shape as NeuShape });
      const size = Math.min(300, Math.max(60, n(v.size) || 200));
      return {
        preview: { height: size + 120, bg: toHex(base), html: `<div class="neu"></div>`, css: `.neu{${body.replace(/\n\s*/g, "")}width:${size}px;height:${size}px;max-width:80%}` },
        code: { label: "CSS", text: `body {\n  background: ${toHex(base)};\n}\n\n.neu {\n  ${body}\n}` },
        note: "Soft UI has low contrast by design. Don't use it alone to show state or for buttons: add a clear label, icon or outline so everyone can see what's clickable.",
      };
    },
  },

  "neo-brutalism-generator": {
    kind: "form",
    fields: [
      { id: "bg", label: "Fill", type: "colorText", default: "#fde047" },
      { id: "borderColor", label: "Border colour", type: "colorText", default: "#111111" },
      { id: "shadow", label: "Shadow colour", type: "colorText", default: "#111111" },
      { id: "border", label: "Border width", type: "number", default: 3, min: 0, max: 10, suffix: "px", slider: true },
      { id: "x", label: "Shadow x", type: "number", default: 6, min: -20, max: 20, suffix: "px", slider: true },
      { id: "y", label: "Shadow y", type: "number", default: 6, min: -20, max: 20, suffix: "px", slider: true },
      { id: "radius", label: "Corner radius", type: "number", default: 8, min: 0, max: 40, suffix: "px", slider: true },
      { id: "page", label: "Page colour", type: "colorText", default: "#fffbeb" },
    ],
    compute: (v) => {
      let bg: RGBA;
      try {
        bg = parseColor(String(v.bg));
      } catch (e) {
        return { note: (e as Error).message, error: true };
      }
      const nb = neoBrutalCss({ bg, border: n(v.border) || 0, borderColor: colorOr(v.borderColor, "#111"), x: n(v.x) || 0, y: n(v.y) || 0, shadow: colorOr(v.shadow, "#111"), radius: n(v.radius) || 0 });
      const css = `.brutal {\n  ${nb.box}\n}\n\n.brutal:hover {\n  ${nb.hover}\n}\n\n.brutal:active {\n  ${nb.active}\n}`;
      const flat = (t: string) => t.replace(/\n\s*/g, "");
      return {
        preview: {
          height: 300,
          bg: toHex(colorOr(v.page, "#fffbeb")),
          html: `<div class="wrap"><div class="brutal card"><strong>Neo-brutalism</strong><span>Thick borders and hard shadows.</span></div><button class="brutal btn" type="button">Press me</button></div>`,
          css: `.wrap{display:grid;gap:20px;justify-items:start;width:min(320px,85%)}.brutal{${flat(nb.box)}font:600 15px system-ui,sans-serif}.brutal:hover{${flat(nb.hover)}}.brutal:active{${flat(nb.active)}}.card{display:grid;gap:4px;padding:18px;width:100%}.card strong{font-size:20px}.btn{padding:10px 18px;cursor:pointer}`,
        },
        code: { label: "CSS", text: css },
      };
    },
  },

  "css-button-generator": {
    kind: "form",
    fields: [
      { id: "label", label: "Button text", type: "text", default: "Get started" },
      {
        id: "style",
        label: "Style",
        type: "select",
        default: "solid",
        options: [
          { value: "solid", label: "Solid" },
          { value: "outline", label: "Outline" },
          { value: "soft", label: "Soft (tinted)" },
          { value: "ghost", label: "Ghost" },
          { value: "gradient", label: "Gradient" },
          { value: "neo", label: "Neo-brutal" },
        ],
      },
      { id: "color", label: "Colour", type: "colorText", default: "#4f46e5" },
      { id: "radius", label: "Corner radius", type: "number", default: 10, min: 0, max: 40, suffix: "px", slider: true },
      { id: "padY", label: "Padding top/bottom", type: "number", default: 12, min: 0, max: 40, suffix: "px", slider: true },
      { id: "padX", label: "Padding left/right", type: "number", default: 22, min: 0, max: 80, suffix: "px", slider: true },
      { id: "fontSize", label: "Font size", type: "number", default: 16, min: 10, max: 32, suffix: "px", slider: true },
      { id: "weight", label: "Font weight", type: "select", default: "600", options: ["400", "500", "600", "700", "800"].map((w) => ({ value: w, label: w })) },
      { id: "className", label: "Class name", type: "text", default: "btn" },
    ],
    compute: (v) => {
      let color: RGBA;
      try {
        color = { ...parseColor(String(v.color)), a: 1 };
      } catch (e) {
        return { note: (e as Error).message, error: true };
      }
      const cls = String(v.className).trim().replace(/[^a-zA-Z0-9_-]/g, "-").replace(/^(\d)/, "_$1") || "btn";
      const b = buttonCss({ style: v.style as ButtonStyle, color, radius: n(v.radius) || 0, padX: n(v.padX) || 0, padY: n(v.padY) || 0, fontSize: n(v.fontSize) || 16, weight: Number(v.weight) || 600, className: cls });
      const label = esc(String(v.label) || "Button");
      const ratio = contrastRatio(b.text, b.fill);
      return {
        results: [{ label: "Text contrast", value: ratioText(ratio), hint: ratio >= 4.5 ? "Passes WCAG AA for normal text." : ratio >= 3 ? "Passes only for large or bold text (3:1)." : "Fails WCAG: pick a darker or lighter colour." }],
        preview: {
          height: 200,
          bg: v.style === "neo" ? "#fffbeb" : "#f8fafc",
          html: `<div class="row"><button class="${cls}" type="button">${label}</button><button class="${cls}" type="button" disabled>Disabled</button></div>`,
          css: `.row{display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:center}${b.css}`,
        },
        code: { label: "CSS", text: b.css },
        note: "Hover, press and Tab to the button in the preview to see every state.",
      };
    },
  },

  "text-shadow-generator": {
    kind: "form",
    fields: [
      { id: "text", label: "Text", type: "text", default: "Shadow" },
      {
        id: "style",
        label: "Style",
        type: "select",
        default: "extrude",
        options: [
          { value: "soft", label: "Soft drop shadow" },
          { value: "lift", label: "Lifted" },
          { value: "extrude", label: "3D extruded" },
          { value: "long", label: "Long shadow" },
          { value: "retro", label: "Retro (two-tone)" },
          { value: "neon", label: "Neon glow" },
          { value: "outline", label: "Outline" },
        ],
      },
      { id: "textColor", label: "Text colour", type: "colorText", default: "#f97316" },
      { id: "color", label: "Shadow colour", type: "colorText", default: "#9a3412" },
      { id: "depth", label: "Depth", type: "number", default: 6, min: 1, max: 40, suffix: "px", slider: true },
      { id: "blur", label: "Blur", type: "number", default: 0, min: 0, max: 40, suffix: "px", slider: true, hint: "For soft, lifted and neon styles." },
      { id: "angle", label: "Angle", type: "number", default: 45, min: 0, max: 359, suffix: "°", slider: true },
      { id: "size", label: "Font size", type: "number", default: 72, min: 16, max: 160, suffix: "px", slider: true },
      { id: "bg", label: "Background", type: "colorText", default: "#fff7ed" },
    ],
    compute: (v) => {
      let color: RGBA;
      try {
        color = parseColor(String(v.color));
      } catch (e) {
        return { note: (e as Error).message, error: true };
      }
      const textColor = colorOr(v.textColor, "#111");
      const shadow = textShadow(v.style as TextShadowStyle, { color, depth: n(v.depth) || 1, blur: n(v.blur) || 0, angle: n(v.angle) || 0 });
      const size = Math.min(160, Math.max(16, n(v.size) || 72));
      const css = `.shadow-text {\n  color: ${toHex(textColor)};\n  text-shadow: ${shadow};\n}`;
      return {
        preview: {
          height: Math.max(200, size * 2 + 60),
          bg: toHex(colorOr(v.bg, "#fff7ed")),
          html: `<p class="shadow-text">${esc(String(v.text) || "Shadow")}</p>`,
          css: `.shadow-text{margin:0;font:800 ${size}px/1.1 system-ui,sans-serif;text-align:center;overflow-wrap:anywhere;color:${toHex(textColor)};text-shadow:${shadow.replace(/\n\s*/g, " ")}}`,
        },
        code: { label: "CSS", text: css },
      };
    },
  },

  "css-blob-generator": {
    kind: "form",
    random: true,
    fields: [
      { id: "spread", label: "Randomness", type: "number", default: 22, min: 0, max: 45, suffix: "%", slider: true, hint: "0 is a circle." },
      { id: "size", label: "Size", type: "number", default: 260, min: 60, max: 400, suffix: "px", slider: true },
      { id: "color", label: "Colour", type: "colorText", default: "#8b5cf6" },
      { id: "color2", label: "Second colour (gradient)", type: "colorText", default: "#ec4899", hint: "Clear it for a single colour." },
      { id: "animate", label: "Morph between shapes", type: "toggle", default: false },
    ],
    compute: (v) => {
      const seed = Number(v.__seed) || 0;
      const spread = n(v.spread) || 0;
      const r1 = blobRadius(seed, spread);
      const r2 = blobRadius(seed + 1000, spread);
      const c1 = colorOr(v.color, "#8b5cf6");
      const c2txt = String(v.color2).trim();
      const fill = c2txt ? `linear-gradient(135deg, ${toHex(c1)}, ${toHex(colorOr(c2txt, "#ec4899"))})` : toHex(c1);
      const size = Math.min(400, Math.max(60, n(v.size) || 260));
      const anim = Boolean(v.animate);
      const css =
        `.blob {\n  width: ${size}px;\n  aspect-ratio: 1;\n  background: ${fill};\n  border-radius: ${r1};` +
        (anim ? `\n  animation: blob-morph 8s ease-in-out infinite alternate;\n}\n\n@keyframes blob-morph {\n  to { border-radius: ${r2}; }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .blob { animation: none; }\n}` : "\n}");
      return {
        results: [{ label: "border-radius", value: r1, primary: true }],
        preview: { height: Math.max(240, size + 60), html: `<div class="blob"></div>`, css: css.replace(`width: ${size}px;`, `width: ${size}px; max-width: 85%;`) },
        code: { label: "CSS", text: css },
        note: "Press New for another shape.",
      };
    },
  },

  /* ---------------- batch 4: backgrounds ---------------- */
  "gradient-generator": {
    kind: "form",
    fields: [
      { id: "type", label: "Type", type: "select", default: "linear", options: [{ value: "linear", label: "Linear" }, { value: "radial", label: "Radial" }, { value: "conic", label: "Conic" }] },
      { id: "angle", label: "Angle", type: "number", default: 135, min: 0, max: 360, suffix: "°", slider: true, hint: "For linear and conic." },
      { id: "stops", label: "Colours", type: "textarea", default: "#6366f1 0%\n#ec4899 50%\n#f59e0b 100%", rows: 4, hint: "One per line: a colour, then an optional position like 40%." },
      { id: "space", label: "Blend colours in", type: "select", default: "oklab", options: [{ value: "oklab", label: "OKLab (smooth, no grey middle)" }, { value: "oklch", label: "OKLCH (vivid, goes round the hue wheel)" }, { value: "srgb", label: "sRGB (classic)" }] },
      { id: "shape", label: "Radial shape", type: "select", default: "circle", options: [{ value: "circle", label: "Circle" }, { value: "ellipse", label: "Ellipse" }] },
      { id: "position", label: "Centre", type: "select", default: "center", options: ["center", "top", "bottom", "left", "right", "top left", "top right", "bottom left", "bottom right"].map((x) => ({ value: x, label: x[0].toUpperCase() + x.slice(1) })), hint: "For radial and conic." },
      { id: "repeating", label: "Repeat", type: "toggle", default: false },
    ],
    compute: (v) => {
      let stops;
      try {
        stops = parseStops(String(v.stops));
      } catch (e) {
        return { note: (e as Error).message, error: true };
      }
      const g = { type: v.type as GradientType, angle: n(v.angle) || 0, stops, space: v.space as Interp, shape: v.shape as "circle" | "ellipse", position: String(v.position), repeating: Boolean(v.repeating) };
      const css = gradientCss(g);
      const fallback = gradientCss({ ...g, space: "srgb" });
      const text = g.space === "srgb" ? `background: ${css};` : `background: ${fallback}; /* older browsers */\nbackground: ${css};`;
      return {
        preview: { height: 300, html: `<div class="g"></div>`, css: `body{padding:0}.g{position:fixed;inset:0;background:${fallback};background:${css}}` },
        code: { label: "CSS", text },
        swatches: stops.map((s) => ({ color: toHex(s.color), value: toHex(s.color), label: s.pos !== null ? `${fmt(s.pos, 2)}%` : undefined })),
      };
    },
  },

  "mesh-gradient-generator": {
    kind: "form",
    random: true,
    fields: [
      { id: "colors", label: "Colours", type: "textarea", default: "#ff7eb3\n#7afcff\n#feff9c\n#a78bfa", rows: 4, hint: "One per line. Press New to move the colour points." },
      { id: "base", label: "Base colour", type: "colorText", default: "#fdf4ff" },
      { id: "points", label: "Colour points", type: "number", default: 5, min: 2, max: 10, slider: true },
      { id: "spread", label: "Softness", type: "number", default: 55, min: 20, max: 100, suffix: "%", slider: true },
    ],
    compute: (v) => {
      let colors: RGBA[];
      try {
        colors = String(v.colors)
          .split(/\n+/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l) => parseColor(l));
      } catch (e) {
        return { note: (e as Error).message, error: true };
      }
      if (!colors.length) return need("one or more colours");
      const base = colorOr(v.base, "#ffffff");
      const pts = meshPoints(colors, n(v.points) || 5, Number(v.__seed) || 0);
      const m = meshCss(base, pts, n(v.spread) || 55);
      const css = `.mesh {\n  background-color: ${m.color};\n  background-image: ${m.image};\n}`;
      return {
        preview: { height: 320, html: `<div class="mesh"></div>`, css: `body{padding:0}.mesh{position:fixed;inset:0;background-color:${m.color};background-image:${m.image.replace(/\n\s*/g, " ")}}` },
        code: { label: "CSS", text: css },
        note: "Need it as an image? The Background Generator makes the same kind of mesh as a PNG at any size.",
      };
    },
  },

  "css-pattern-generator": {
    kind: "form",
    fields: [
      { id: "kind", label: "Pattern", type: "select", default: "dots", options: (Object.keys(PATTERN_LABELS) as PatternKind[]).map((k) => ({ value: k, label: PATTERN_LABELS[k] })) },
      { id: "fg", label: "Pattern colour", type: "colorText", default: "#6366f1" },
      { id: "bg", label: "Background", type: "colorText", default: "#eef2ff" },
      { id: "size", label: "Tile size", type: "number", default: 24, min: 4, max: 200, suffix: "px", slider: true },
      { id: "weight", label: "Thickness", type: "number", default: 2, min: 0.5, max: 40, step: 0.5, suffix: "px", slider: true, hint: "Line width or dot radius." },
      { id: "opacity", label: "Pattern opacity", type: "number", default: 100, min: 5, max: 100, suffix: "%", slider: true },
    ],
    compute: (v) => {
      let fg: RGBA;
      try {
        fg = parseColor(String(v.fg));
      } catch (e) {
        return { note: (e as Error).message, error: true };
      }
      fg = { ...fg, a: fg.a * ((n(v.opacity) || 100) / 100) };
      const lines = patternCss(v.kind as PatternKind, { fg, bg: colorOr(v.bg, "#ffffff"), size: n(v.size) || 24, weight: n(v.weight) || 1 });
      return {
        preview: { height: 300, html: `<div class="p"></div>`, css: `body{padding:0}.p{position:fixed;inset:0;${lines.join("").replace(/\n\s*/g, " ")}}` },
        code: { label: "CSS", text: `.pattern {\n  ${lines.join("\n  ")}\n}` },
      };
    },
  },

  "css-noise-generator": { kind: "component", component: "NoiseGenerator" },
  "background-generator": { kind: "component", component: "BackgroundGenerator" },

  /* ---------------- batch 5: fonts ---------------- */
  "font-pairing": {
    kind: "form",
    fields: [
      { id: "pair", label: "Pairing", type: "select", default: PAIRINGS[0].id, options: [...PAIRINGS.map((p) => ({ value: p.id, label: `${p.heading} + ${p.body}` })), { value: "custom", label: "My own fonts (below)" }] },
      { id: "load", label: "Show the real fonts (loads them from Google Fonts)", type: "toggle", default: false },
      { id: "heading", label: "Heading font", type: "text", default: "Space Grotesk", placeholder: "A Google Fonts family name", hint: "Used when Pairing is My own fonts." },
      { id: "body", label: "Body font", type: "text", default: "Inter", placeholder: "A Google Fonts family name", hint: "Used when Pairing is My own fonts." },
      { id: "title", label: "Heading text", type: "text", default: "Good type is invisible" },
      { id: "text", label: "Body text", type: "textarea", rows: 3, default: "Readers notice bad typography, not good typography. A strong pairing gives headings their own voice while the body text stays calm and easy to read for a long time." },
      { id: "hsize", label: "Heading size", type: "number", default: 44, min: 16, max: 96, suffix: "px", slider: true },
      { id: "bsize", label: "Body size", type: "number", default: 17, min: 12, max: 24, suffix: "px", slider: true },
    ],
    compute: (v) => {
      const preset = PAIRINGS.find((p) => p.id === v.pair);
      const heading = preset ? preset.heading : cleanFamily(String(v.heading));
      const body = preset ? preset.body : cleanFamily(String(v.body));
      if (!heading || !body) return need("a heading font and a body font");
      const hw = preset?.headingWeight ?? 700;
      const hStack = preset?.headingStack ?? 'system-ui, sans-serif';
      const bStack = preset?.bodyStack ?? 'system-ui, sans-serif';
      const url = googleFontsUrl(heading, hw, body);
      const hs = Math.min(96, Math.max(16, n(v.hsize) || 44));
      const bs = Math.min(24, Math.max(12, n(v.bsize) || 17));
      const css = `h1, h2, h3 {\n  font-family: "${heading}", ${hStack};\n  font-weight: ${hw};\n  line-height: 1.15;\n}\n\nbody {\n  font-family: "${body}", ${bStack};\n  font-size: ${bs}px;\n  line-height: 1.6;\n}`;
      const load = Boolean(v.load);
      return {
        results: [
          { label: "Heading", value: `${heading} ${hw}` },
          { label: "Body", value: `${body} 400 / 700` },
          ...(preset ? [{ label: "Mood", value: preset.mood, hint: preset.why }] : []),
        ],
        preview: {
          height: 360,
          bg: "#ffffff",
          fonts: load ? [url] : [],
          html: `<article><p class="k">${esc(preset?.mood ?? "Your pairing")}</p><h1>${esc(String(v.title) || "Heading")}</h1><p class="b">${esc(String(v.text) || "Body text")}</p><p class="b"><strong>Bold text</strong> and <em>italic text</em> in the body font.</p></article>`,
          css: `body{place-items:start;color:#18181b}article{max-width:62ch}h1{margin:0 0 14px;font:${hw} ${hs}px/1.15 "${heading}",${hStack}}.b{margin:0 0 12px;font:400 ${bs}px/1.6 "${body}",${bStack}}.k{margin:0 0 8px;font:600 12px/1 ${'system-ui,sans-serif'};letter-spacing:.08em;text-transform:uppercase;color:#71717a}`,
        },
        code: { label: "HTML and CSS", text: `<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="${url}">\n\n<style>\n${css}\n</style>` },
        note: load ? undefined : "The preview is using fallback fonts. Turn on “Show the real fonts” to load the real ones from Google Fonts.",
      };
    },
  },

  "font-inspector": { kind: "component", component: "FontInspector" },

  /* ---------------- batch 6: SVG ---------------- */
  "svg-optimizer": {
    kind: "text",
    sample: SAMPLE_SVG,
    inputLabel: "SVG code",
    outputLabel: "Optimized SVG",
    placeholder: "Paste SVG code here",
    mono: true,
    downloadName: "optimized.svg",
    options: [
      { id: "precision", label: "Decimals", type: "number", default: 2, min: 0, max: 6 },
      { id: "removeEditorData", label: "Editor data", type: "toggle", default: true },
      { id: "removeMetadata", label: "Metadata", type: "toggle", default: true },
      { id: "removeComments", label: "Comments", type: "toggle", default: true },
      { id: "removeUnusedIds", label: "Unused IDs", type: "toggle", default: true },
      { id: "shortenColors", label: "Short colours", type: "toggle", default: true },
      { id: "collapseGroups", label: "Empty groups", type: "toggle", default: true },
      { id: "removeScripts", label: "Scripts and handlers", type: "toggle", default: true },
      { id: "removeTitle", label: "Title and description", type: "toggle", default: false },
      { id: "removeDimensions", label: "Width and height", type: "toggle", default: false },
      { id: "pretty", label: "Indent output", type: "toggle", default: false },
    ],
    run: (input, o) => {
      if (!input.trim()) return { output: "", note: "Paste SVG code to optimize it." };
      try {
        const r = optimizeSvg(input, {
          precision: Number(o.precision),
          removeEditorData: Boolean(o.removeEditorData),
          removeMetadata: Boolean(o.removeMetadata),
          removeComments: Boolean(o.removeComments),
          removeUnusedIds: Boolean(o.removeUnusedIds),
          shortenColors: Boolean(o.shortenColors),
          collapseGroups: Boolean(o.collapseGroups),
          removeScripts: Boolean(o.removeScripts),
          removeTitle: Boolean(o.removeTitle),
          removeDimensions: Boolean(o.removeDimensions),
          pretty: Boolean(o.pretty),
        });
        const saved = r.before ? Math.round((1 - r.after / r.before) * 1000) / 10 : 0;
        return {
          output: r.output,
          stats: [
            { label: "Before", value: `${r.before.toLocaleString("en-US")} B` },
            { label: "After", value: `${r.after.toLocaleString("en-US")} B` },
            { label: "Saved", value: `${saved}%` },
          ],
          note: r.removed.length ? `Removed: ${r.removed.join(", ")}.` : "Nothing to remove; numbers and spacing were tidied.",
        };
      } catch (e) {
        return { output: "", error: true, note: (e as Error).message };
      }
    },
  },

  "svg-inspector": { kind: "component", component: "SvgInspector" },
  "svg-to-png": { kind: "component", component: "SvgToPng" },
};
