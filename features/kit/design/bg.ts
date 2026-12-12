/** Background engines: gradients, mesh gradients, CSS patterns, SVG noise and full wallpapers. Pure functions (strings only). */
import { fmt, parseColor, rgbString, seeded, toHex, type RGBA } from "./color";

/* ---------------- gradient stops ---------------- */

export interface Stop {
  color: RGBA;
  /** 0–100, or null to let the browser space it. */
  pos: number | null;
  src: string;
}

/** One stop per line: "<colour> [position%]". Colours may contain spaces and commas (rgb(), oklch()). */
export function parseStops(text: string): Stop[] {
  const lines = text
    .split("\n")
    .map((l) => l.trim().replace(/,$/, ""))
    .filter(Boolean);
  const stops = lines.map((line, i) => {
    const m = line.match(/^(.*?)(?:\s+(-?\d+(?:\.\d+)?)%?)?$/);
    const src = (m?.[1] ?? line).trim();
    try {
      return { color: parseColor(src), pos: m?.[2] !== undefined ? Number(m[2]) : null, src };
    } catch (e) {
      throw new Error(`Line ${i + 1}: ${e instanceof Error ? e.message : e}`);
    }
  });
  if (stops.length < 2) throw new Error("Add at least two colours, one per line.");
  return stops;
}

const stopText = (s: Stop) => `${s.color.a < 1 ? rgbString(s.color) : toHex(s.color)}${s.pos !== null ? ` ${fmt(s.pos, 2)}%` : ""}`;

export type GradientType = "linear" | "radial" | "conic";
export type Interp = "srgb" | "oklab" | "oklch";

export interface GradientInput {
  type: GradientType;
  angle: number;
  stops: Stop[];
  /** Colour space the browser interpolates in. sRGB is the classic behaviour (no `in` clause). */
  space: Interp;
  shape: "circle" | "ellipse";
  /** "center", "top left", "30% 70%"… */
  position: string;
  repeating: boolean;
}

export function gradientCss(g: GradientInput): string {
  const fn = `${g.repeating ? "repeating-" : ""}${g.type}-gradient`;
  const stops = g.stops.map(stopText).join(", ");
  const inClause = g.space === "srgb" ? "" : `in ${g.space}${g.space === "oklch" ? " shorter hue" : ""}`;
  let head: string;
  if (g.type === "linear") head = [inClause, `${fmt(g.angle, 1)}deg`].filter(Boolean).join(" ");
  else if (g.type === "radial") head = [inClause, `${g.shape} at ${g.position}`].filter(Boolean).join(" ");
  else head = [inClause, `from ${fmt(g.angle, 1)}deg at ${g.position}`].filter(Boolean).join(" ");
  return `${fn}(${head}, ${stops})`;
}

/* ---------------- mesh gradients ---------------- */

export interface MeshPoint {
  x: number;
  y: number;
  color: RGBA;
}

/** Scatter `count` colour points over the canvas, repeatable per seed. Points keep a little apart. */
export function meshPoints(colors: RGBA[], count: number, seed: number): MeshPoint[] {
  const rnd = seeded(seed * 2654435761 + 11);
  const n = Math.min(10, Math.max(2, Math.round(count)));
  const pts: MeshPoint[] = [];
  for (let i = 0; i < n; i++) {
    let best = { x: 50, y: 50 };
    let bestD = -1;
    /* Best of a few candidates: the one furthest from the points so far. */
    for (let t = 0; t < 8; t++) {
      const c = { x: Math.round(rnd() * 100), y: Math.round(rnd() * 100) };
      const d = pts.length ? Math.min(...pts.map((p) => Math.hypot(p.x - c.x, p.y - c.y))) : 1;
      if (d > bestD) {
        bestD = d;
        best = c;
      }
    }
    pts.push({ ...best, color: colors[i % colors.length] });
  }
  return pts;
}

export function meshCss(base: RGBA, pts: MeshPoint[], spread: number): { color: string; image: string } {
  const s = Math.min(100, Math.max(10, spread));
  return {
    color: toHex(base),
    image: pts.map((p) => `radial-gradient(at ${p.x}% ${p.y}%, ${toHex(p.color)} 0px, transparent ${s}%)`).join(",\n    "),
  };
}

/* ---------------- CSS patterns ---------------- */

export type PatternKind = "dots" | "grid" | "lines" | "diagonal" | "checks" | "cross" | "zigzag" | "triangles" | "waves" | "plaid" | "boxes" | "polka";

export const PATTERN_LABELS: Record<PatternKind, string> = {
  dots: "Dots",
  polka: "Polka dots (offset)",
  grid: "Grid",
  boxes: "Graph paper",
  lines: "Horizontal lines",
  diagonal: "Diagonal stripes",
  checks: "Checkerboard",
  cross: "Crosses",
  zigzag: "Zigzag",
  triangles: "Triangles",
  waves: "Waves",
  plaid: "Plaid",
};

export interface PatternInput {
  fg: RGBA;
  bg: RGBA;
  /** Tile size in px. */
  size: number;
  /** Line thickness or dot radius in px. */
  weight: number;
}

/** Encode an SVG for a CSS url(): keeps it readable and short (no base64). */
export function svgDataUri(svg: string): string {
  const s = svg
    .replace(/"/g, "'")
    .replace(/\s+/g, " ")
    .replace(/[\r\n%#()<>?[\\\]^`{|}]/g, encodeURIComponent);
  return `url("data:image/svg+xml,${s}")`;
}

/** CSS declarations (one per line, no selector) for a repeating pattern. */
export function patternCss(kind: PatternKind, o: PatternInput): string[] {
  const fg = o.fg.a < 1 ? rgbString(o.fg) : toHex(o.fg);
  const bg = toHex(o.bg);
  const s = Math.max(2, Math.round(o.size));
  const w = Math.max(0.5, Math.min(s / 2, o.weight));
  const px = (n: number) => `${fmt(n, 2)}px`;
  const out = (image: string, size: string, position?: string) => [`background-color: ${bg};`, `background-image: ${image};`, `background-size: ${size};`, ...(position ? [`background-position: ${position};`] : [])];
  switch (kind) {
    case "dots":
      return out(`radial-gradient(${fg} ${px(w)}, transparent ${px(w + 0.5)})`, `${px(s)} ${px(s)}`);
    case "polka":
      return out(`radial-gradient(${fg} ${px(w)}, transparent ${px(w + 0.5)}),\n    radial-gradient(${fg} ${px(w)}, transparent ${px(w + 0.5)})`, `${px(s)} ${px(s)}`, `0 0, ${px(s / 2)} ${px(s / 2)}`);
    case "grid":
      return out(`linear-gradient(${fg} ${px(w)}, transparent ${px(w)}),\n    linear-gradient(90deg, ${fg} ${px(w)}, transparent ${px(w)})`, `${px(s)} ${px(s)}`);
    case "boxes": {
      const fine = o.fg.a < 1 ? rgbString({ ...o.fg, a: o.fg.a * 0.4 }) : rgbString({ ...o.fg, a: 0.4 });
      return out(
        `linear-gradient(${fg} ${px(w)}, transparent ${px(w)}),\n    linear-gradient(90deg, ${fg} ${px(w)}, transparent ${px(w)}),\n    linear-gradient(${fine} ${px(Math.max(0.5, w / 2))}, transparent ${px(Math.max(0.5, w / 2))}),\n    linear-gradient(90deg, ${fine} ${px(Math.max(0.5, w / 2))}, transparent ${px(Math.max(0.5, w / 2))})`,
        `${px(s * 5)} ${px(s * 5)}, ${px(s * 5)} ${px(s * 5)}, ${px(s)} ${px(s)}, ${px(s)} ${px(s)}`
      );
    }
    case "lines":
      return out(`linear-gradient(${fg} ${px(w)}, transparent ${px(w)})`, `100% ${px(s)}`);
    case "diagonal":
      return out(`repeating-linear-gradient(45deg, ${fg} 0 ${px(w)}, transparent ${px(w)} ${px(s)})`, "auto");
    case "checks":
      return out(`conic-gradient(${fg} 25%, transparent 0 50%, ${fg} 0 75%, transparent 0)`, `${px(s)} ${px(s)}`);
    case "cross": {
      const arm = s * 0.3;
      const c = s / 2;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><path d="M${c - arm / 2} ${c}H${c + arm / 2}M${c} ${c - arm / 2}V${c + arm / 2}" stroke="${toHex(o.fg)}" stroke-opacity="${o.fg.a}" stroke-width="${w}"/></svg>`;
      return out(svgDataUri(svg), `${px(s)} ${px(s)}`);
    }
    case "zigzag": {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s / 2}"><path d="M0 ${s / 4} L${s / 4} ${w} L${s / 2} ${s / 4} L${(s * 3) / 4} ${w} L${s} ${s / 4}" fill="none" stroke="${toHex(o.fg)}" stroke-opacity="${o.fg.a}" stroke-width="${w}"/></svg>`;
      return out(svgDataUri(svg), `${px(s)} ${px(s / 2)}`);
    }
    case "triangles": {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><path d="M0 ${s} L${s / 2} 0 L${s} ${s} Z" fill="${toHex(o.fg)}" fill-opacity="${o.fg.a}"/></svg>`;
      return out(svgDataUri(svg), `${px(s)} ${px(s)}`);
    }
    case "waves": {
      const h = s / 2;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${h}"><path d="M0 ${h / 2} Q ${s / 4} ${h / 2 - h / 2.5} ${s / 2} ${h / 2} T ${s} ${h / 2}" fill="none" stroke="${toHex(o.fg)}" stroke-opacity="${o.fg.a}" stroke-width="${w}"/></svg>`;
      return out(svgDataUri(svg), `${px(s)} ${px(h)}`);
    }
    case "plaid": {
      const a = rgbString({ ...o.fg, a: o.fg.a * 0.45 });
      return out(`repeating-linear-gradient(0deg, ${a} 0 ${px(w * 2)}, transparent ${px(w * 2)} ${px(s / 2)}),\n    repeating-linear-gradient(90deg, ${a} 0 ${px(w * 2)}, transparent ${px(w * 2)} ${px(s / 2)})`, "auto");
    }
  }
}

/* ---------------- noise ---------------- */

export interface NoiseInput {
  /** feTurbulence baseFrequency, 0.1–2. */
  frequency: number;
  octaves: number;
  /** 0–1. */
  opacity: number;
  /** Tile size in px. */
  size: number;
  /** Black-and-white grain rather than coloured. */
  mono: boolean;
  seed: number;
}

/** A grain tile as SVG: fractal noise through feTurbulence, greyscale or colour, at the given opacity. */
export function noiseSvg(o: NoiseInput, width = o.size, height = o.size): string {
  const f = Math.min(2, Math.max(0.05, o.frequency));
  const oct = Math.min(6, Math.max(1, Math.round(o.octaves)));
  const op = Math.min(1, Math.max(0, o.opacity));
  const matrix = o.mono ? `<feColorMatrix type="saturate" values="0"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${fmt(f, 3)}" numOctaves="${oct}" seed="${Math.round(o.seed) % 1000}" stitchTiles="stitch"/>${matrix}</filter><rect width="100%" height="100%" filter="url(#n)" opacity="${fmt(op, 3)}"/></svg>`;
}

/* ---------------- wallpapers ---------------- */

export type WallStyle = "mesh" | "linear" | "radial" | "aurora" | "dots" | "grid" | "stripes";

export interface WallInput {
  width: number;
  height: number;
  style: WallStyle;
  colors: RGBA[];
  base: RGBA;
  seed: number;
  /** 0–1 grain over the top. */
  grain: number;
  angle: number;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const svgColor = (c: RGBA) => `stop-color="${toHex({ ...c, a: 1 })}" stop-opacity="${fmt(c.a, 3)}"`;

/** A full wallpaper as one SVG (gradients, mesh, pattern, optional grain), ready to show or rasterise. */
export function wallpaperSvg(o: WallInput): string {
  const W = Math.round(o.width);
  const H = Math.round(o.height);
  const cols = o.colors.length ? o.colors : [o.base];
  const defs: string[] = [];
  const body: string[] = [`<rect width="${W}" height="${H}" fill="${toHex({ ...o.base, a: 1 })}"/>`];
  const big = Math.max(W, H);
  switch (o.style) {
    case "linear": {
      const r = (o.angle * Math.PI) / 180;
      const x = Math.sin(r) / 2;
      const y = -Math.cos(r) / 2;
      defs.push(`<linearGradient id="g" x1="${fmt(0.5 - x, 4)}" y1="${fmt(0.5 - y, 4)}" x2="${fmt(0.5 + x, 4)}" y2="${fmt(0.5 + y, 4)}">${cols.map((c, i) => `<stop offset="${fmt(cols.length === 1 ? 0 : i / (cols.length - 1), 4)}" ${svgColor(c)}/>`).join("")}</linearGradient>`);
      body.push(`<rect width="${W}" height="${H}" fill="url(#g)"/>`);
      break;
    }
    case "radial":
      defs.push(`<radialGradient id="g" cx="50%" cy="50%" r="75%">${cols.map((c, i) => `<stop offset="${fmt(cols.length === 1 ? 0 : i / (cols.length - 1), 4)}" ${svgColor(c)}/>`).join("")}</radialGradient>`);
      body.push(`<rect width="${W}" height="${H}" fill="url(#g)"/>`);
      break;
    case "mesh":
    case "aurora": {
      const pts = meshPoints(cols, o.style === "aurora" ? Math.max(3, cols.length) : Math.max(4, cols.length + 1), o.seed);
      pts.forEach((p, i) => {
        defs.push(`<radialGradient id="m${i}" gradientUnits="userSpaceOnUse" cx="${(p.x / 100) * W}" cy="${(o.style === "aurora" ? 0.15 + (p.y / 100) * 0.5 : p.y / 100) * H}" r="${fmt(big * (o.style === "aurora" ? 0.45 : 0.6), 1)}"${o.style === "aurora" ? ` gradientTransform="translate(${(p.x / 100) * W} 0) scale(1 0.45) translate(${-(p.x / 100) * W} 0)"` : ""}><stop offset="0" ${svgColor(p.color)}/><stop offset="1" stop-color="${toHex({ ...p.color, a: 1 })}" stop-opacity="0"/></radialGradient>`);
        body.push(`<rect width="${W}" height="${H}" fill="url(#m${i})"/>`);
      });
      break;
    }
    case "dots":
    case "grid":
    case "stripes": {
      const s = Math.max(8, Math.round(big / 40));
      const c = toHex({ ...cols[0], a: 1 });
      const op = fmt(cols[0].a, 3);
      const tile =
        o.style === "dots"
          ? `<circle cx="${s / 2}" cy="${s / 2}" r="${fmt(s / 8, 2)}" fill="${c}" fill-opacity="${op}"/>`
          : o.style === "grid"
            ? `<path d="M${s} 0H0V${s}" fill="none" stroke="${c}" stroke-opacity="${op}" stroke-width="${fmt(Math.max(1, s / 24), 2)}"/>`
            : `<rect width="${s / 2}" height="${s}" fill="${c}" fill-opacity="${op}"/>`;
      defs.push(`<pattern id="p" width="${s}" height="${s}" patternUnits="userSpaceOnUse"${o.style === "stripes" ? ` patternTransform="rotate(${fmt(o.angle, 1)})"` : ""}>${tile}</pattern>`);
      if (cols.length > 1) {
        defs.push(`<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">${cols.slice(1).map((col, i, a) => `<stop offset="${fmt(a.length === 1 ? 0 : i / (a.length - 1), 4)}" ${svgColor(col)}/>`).join("")}</linearGradient>`);
        body.push(`<rect width="${W}" height="${H}" fill="url(#g)"/>`);
      }
      body.push(`<rect width="${W}" height="${H}" fill="url(#p)"/>`);
      break;
    }
  }
  if (o.grain > 0) {
    defs.push(`<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" seed="${Math.round(o.seed) % 1000}" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`);
    body.push(`<rect width="${W}" height="${H}" filter="url(#grain)" opacity="${fmt(Math.min(1, o.grain), 3)}" style="mix-blend-mode:overlay"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><title>${esc("Wallpaper")}</title><defs>${defs.join("")}</defs>${body.join("")}</svg>`;
}

export const WALLPAPER_SIZES: { id: string; label: string; w: number; h: number }[] = [
  { id: "fhd", label: "Desktop Full HD (1920 × 1080)", w: 1920, h: 1080 },
  { id: "qhd", label: "Desktop QHD (2560 × 1440)", w: 2560, h: 1440 },
  { id: "4k", label: "Desktop 4K (3840 × 2160)", w: 3840, h: 2160 },
  { id: "mac", label: "MacBook (2880 × 1864)", w: 2880, h: 1864 },
  { id: "iphone", label: "iPhone (1179 × 2556)", w: 1179, h: 2556 },
  { id: "android", label: "Android (1080 × 2400)", w: 1080, h: 2400 },
  { id: "ipad", label: "iPad (2048 × 2732)", w: 2048, h: 2732 },
  { id: "og", label: "Social preview (1200 × 630)", w: 1200, h: 630 },
  { id: "square", label: "Square (2048 × 2048)", w: 2048, h: 2048 },
];
