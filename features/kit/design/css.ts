/** CSS effect generators (shadows, radius, glass, soft UI, neo-brutalism, buttons, text shadows, blobs). Pure functions. */
import { contrastRatio, fmt, fromOklch, mixOklab, parseColor, rgbString, seeded, toHex, toOklch, type RGBA } from "./color";

const px = (n: number) => {
  const v = fmt(n, 2);
  return v === "0" ? "0" : `${v}px`;
};
const withAlpha = (c: RGBA, a: number): RGBA => ({ ...c, a: Math.min(1, Math.max(0, a)) });

/* ---------------- box-shadow ---------------- */

export interface ShadowInput {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: RGBA;
  /** 0–1, multiplied into the colour's own alpha. */
  opacity: number;
  /** 1–8. More layers give a softer, more natural falloff. */
  layers: number;
  inset: boolean;
}

/**
 * One or more stacked shadows. With several layers, each layer doubles the previous offset and blur
 * (the "smooth shadow" technique), and the opacity is shared out so the total darkness stays similar.
 */
export function boxShadow({ x, y, blur, spread, color, opacity, layers, inset }: ShadowInput): string {
  const n = Math.min(8, Math.max(1, Math.round(layers)));
  const col = (a: number) => rgbString(withAlpha(color, color.a * a));
  const pre = inset ? "inset " : "";
  if (n === 1) return `${pre}${px(x)} ${px(y)} ${px(blur)} ${px(spread)} ${col(opacity)}`;
  const parts: string[] = [];
  for (let i = 0; i < n; i++) {
    /* Layer sizes 1/2^(n-1) … 1: the last layer has the full offset and blur. */
    const f = 2 ** i / 2 ** (n - 1);
    parts.push(`${pre}${px(x * f)} ${px(y * f)} ${px(blur * f)} ${px(spread * f)} ${col(Math.max(0.01, (opacity * 1.6) / n))}`);
  }
  return parts.join(",\n    ");
}

/* ---------------- border-radius ---------------- */

/** The shortest border-radius shorthand for four corners (top-left, top-right, bottom-right, bottom-left). */
export function radiusShorthand(tl: string, tr: string, br: string, bl: string): string {
  if (tl === tr && tr === br && br === bl) return tl;
  if (tl === br && tr === bl) return `${tl} ${tr}`;
  if (tr === bl) return `${tl} ${tr} ${br}`;
  return `${tl} ${tr} ${br} ${bl}`;
}

/* ---------------- glassmorphism ---------------- */

export function glassCss(o: { tint: RGBA; alpha: number; blur: number; saturate: number; border: number; radius: number }): string {
  const bg = rgbString(withAlpha(o.tint, o.alpha));
  const edge = rgbString(withAlpha(o.tint, Math.min(1, o.border)));
  const filter = `blur(${px(o.blur)})${o.saturate !== 100 ? ` saturate(${fmt(o.saturate, 0)}%)` : ""}`;
  return [
    `background: ${bg};`,
    `-webkit-backdrop-filter: ${filter};`,
    `backdrop-filter: ${filter};`,
    `border: 1px solid ${edge};`,
    `border-radius: ${px(o.radius)};`,
    `box-shadow: 0 8px 32px ${rgbString({ r: 0, g: 0, b: 0, a: 0.12 })};`,
  ].join("\n  ");
}

/* ---------------- neumorphism ---------------- */

export type NeuShape = "flat" | "concave" | "convex" | "pressed";

/** Lighter and darker versions of a surface colour, moved in OKLCH lightness. */
export function neuTones(base: RGBA, intensity: number): { light: RGBA; dark: RGBA } {
  const [L, C, h] = toOklch(base);
  const k = Math.min(0.5, Math.max(0.01, intensity));
  return { light: fromOklch(Math.min(1, L + k * 0.6), C * 0.9, h), dark: fromOklch(Math.max(0, L - k * 0.6), C, h) };
}

export function neumorphismCss(o: { base: RGBA; distance: number; blur: number; intensity: number; radius: number; shape: NeuShape }): string {
  const { light, dark } = neuTones(o.base, o.intensity);
  const d = px(o.distance);
  const nd = px(-o.distance);
  const b = px(o.blur);
  const [L, C, h] = toOklch(o.base);
  const lines = [`border-radius: ${px(o.radius)};`];
  if (o.shape === "pressed") {
    lines.push(`background: ${toHex(o.base)};`, `box-shadow: inset ${d} ${d} ${b} ${toHex(dark)},\n    inset ${nd} ${nd} ${b} ${toHex(light)};`);
  } else {
    const shift = Math.min(0.06, o.intensity * 0.25);
    const a = fromOklch(L + shift, C, h);
    const z = fromOklch(L - shift, C, h);
    const bg =
      o.shape === "concave"
        ? `linear-gradient(145deg, ${toHex(z)}, ${toHex(a)})`
        : o.shape === "convex"
          ? `linear-gradient(145deg, ${toHex(a)}, ${toHex(z)})`
          : toHex(o.base);
    lines.push(`background: ${bg};`, `box-shadow: ${d} ${d} ${b} ${toHex(dark)},\n    ${nd} ${nd} ${b} ${toHex(light)};`);
  }
  return lines.join("\n  ");
}

/* ---------------- readable text colour ---------------- */

/** Black or white, whichever reads better on the colour. */
export function textOn(bg: RGBA): RGBA {
  const white = { r: 255, g: 255, b: 255, a: 1 };
  const black = { r: 17, g: 17, b: 17, a: 1 };
  return contrastRatio(white, bg) >= contrastRatio(black, bg) ? white : black;
}

/* ---------------- buttons ---------------- */

export type ButtonStyle = "solid" | "outline" | "soft" | "neo" | "gradient" | "ghost";

export interface ButtonInput {
  style: ButtonStyle;
  color: RGBA;
  radius: number;
  padX: number;
  padY: number;
  fontSize: number;
  weight: number;
  className: string;
}

/** A button's CSS, with hover, active, focus-visible and disabled states. Also returns the text colour used. */
export function buttonCss(o: ButtonInput): { css: string; text: RGBA; fill: RGBA } {
  const c = o.color;
  const hover = mixOklab(c, { r: 0, g: 0, b: 0, a: 1 }, 0.12);
  const soft = mixOklab(c, { r: 255, g: 255, b: 255, a: 1 }, 0.85);
  const softText = mixOklab(c, { r: 0, g: 0, b: 0, a: 1 }, 0.35);
  const sel = `.${o.className}`;
  const base = [
    "display: inline-flex;",
    "align-items: center;",
    "justify-content: center;",
    "gap: 0.5em;",
    `padding: ${px(o.padY)} ${px(o.padX)};`,
    `font: ${o.weight} ${px(o.fontSize)}/1.2 system-ui, sans-serif;`,
    `border-radius: ${px(o.radius)};`,
    "cursor: pointer;",
    "text-decoration: none;",
    "transition: background-color 0.15s, color 0.15s, box-shadow 0.15s, transform 0.1s;",
  ];
  let text: RGBA;
  let fill: RGBA;
  let own: string[];
  let hov: string[];
  let act = ["transform: translateY(1px);"];
  switch (o.style) {
    case "solid":
      text = textOn(c);
      fill = c;
      own = [`background: ${toHex(c)};`, `color: ${toHex(text)};`, "border: 0;"];
      hov = [`background: ${toHex(hover)};`];
      break;
    case "outline":
      text = c;
      fill = { r: 255, g: 255, b: 255, a: 1 };
      own = ["background: transparent;", `color: ${toHex(c)};`, `border: 2px solid ${toHex(c)};`];
      hov = [`background: ${toHex(c)};`, `color: ${toHex(textOn(c))};`];
      break;
    case "soft":
      text = softText;
      fill = soft;
      own = [`background: ${toHex(soft)};`, `color: ${toHex(softText)};`, "border: 0;"];
      hov = [`background: ${toHex(mixOklab(c, { r: 255, g: 255, b: 255, a: 1 }, 0.75))};`];
      break;
    case "ghost":
      text = softText;
      fill = { r: 255, g: 255, b: 255, a: 1 };
      own = ["background: transparent;", `color: ${toHex(softText)};`, "border: 0;"];
      hov = [`background: ${toHex(soft)};`];
      break;
    case "gradient": {
      const [L, C, h] = toOklch(c);
      const end = fromOklch(L, C, (h + 40) % 360);
      text = textOn(mixOklab(c, end, 0.5));
      fill = mixOklab(c, end, 0.5);
      own = [`background: linear-gradient(135deg, ${toHex(c)}, ${toHex(end)});`, `color: ${toHex(text)};`, "border: 0;"];
      hov = ["filter: brightness(0.95) saturate(1.1);"];
      break;
    }
    case "neo":
      text = textOn(c);
      fill = c;
      own = [`background: ${toHex(c)};`, `color: ${toHex(text)};`, "border: 2px solid #111111;", "box-shadow: 4px 4px 0 #111111;"];
      hov = ["transform: translate(-1px, -1px);", "box-shadow: 5px 5px 0 #111111;"];
      act = ["transform: translate(3px, 3px);", "box-shadow: 1px 1px 0 #111111;"];
      break;
  }
  const block = (s: string, lines: string[]) => `${s} {\n  ${lines.join("\n  ")}\n}`;
  const css = [
    block(sel, [...base, ...own]),
    block(`${sel}:hover`, hov),
    block(`${sel}:active`, act),
    block(`${sel}:focus-visible`, [`outline: 3px solid ${toHex(o.style === "solid" || o.style === "neo" ? hover : c)};`, "outline-offset: 2px;"]),
    block(`${sel}:disabled`, ["opacity: 0.5;", "cursor: not-allowed;", "transform: none;"]),
    `@media (prefers-reduced-motion: reduce) {\n  ${sel} { transition: none; }\n}`,
  ].join("\n\n");
  return { css, text, fill };
}

/* ---------------- neo-brutalism ---------------- */

export function neoBrutalCss(o: { bg: RGBA; border: number; borderColor: RGBA; x: number; y: number; shadow: RGBA; radius: number }): { box: string; hover: string; active: string } {
  return {
    box: [
      `background: ${toHex(o.bg)};`,
      `color: ${toHex(textOn(o.bg))};`,
      `border: ${px(o.border)} solid ${toHex(o.borderColor)};`,
      `border-radius: ${px(o.radius)};`,
      `box-shadow: ${px(o.x)} ${px(o.y)} 0 ${toHex(o.shadow)};`,
      "transition: transform 0.1s, box-shadow 0.1s;",
    ].join("\n  "),
    hover: [`transform: translate(${px(-o.x / 4)}, ${px(-o.y / 4)});`, `box-shadow: ${px(o.x * 1.25)} ${px(o.y * 1.25)} 0 ${toHex(o.shadow)};`].join("\n  "),
    active: [`transform: translate(${px(o.x)}, ${px(o.y)});`, `box-shadow: 0 0 0 ${toHex(o.shadow)};`].join("\n  "),
  };
}

/* ---------------- text-shadow ---------------- */

export type TextShadowStyle = "soft" | "extrude" | "long" | "neon" | "outline" | "retro" | "lift";

export function textShadow(style: TextShadowStyle, o: { color: RGBA; depth: number; blur: number; angle: number }): string {
  const c = o.color;
  const depth = Math.min(60, Math.max(1, Math.round(o.depth)));
  const rad = (o.angle * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const step = (k: number, col: RGBA, blur = 0) => `${px(dx * k)} ${px(dy * k)} ${px(blur)} ${rgbString(col)}`;
  switch (style) {
    case "soft":
      return step(depth, withAlpha(c, c.a * 0.35), o.blur);
    case "lift":
      return [step(1, withAlpha(c, c.a * 0.25), 1), step(depth, withAlpha(c, c.a * 0.2), o.blur || depth * 2)].join(", ");
    case "extrude": {
      /* Each layer a little darker, so the sides read as depth. */
      const out: string[] = [];
      for (let k = 1; k <= depth; k++) out.push(step(k, mixOklab(c, { r: 0, g: 0, b: 0, a: 1 }, (k / depth) * 0.35)));
      out.push(step(depth + 1, withAlpha({ r: 0, g: 0, b: 0, a: 1 }, 0.25), o.blur || depth));
      return out.join(",\n    ");
    }
    case "long": {
      const out: string[] = [];
      for (let k = 1; k <= depth; k++) out.push(step(k, withAlpha(c, c.a * (1 - k / (depth + 1)))));
      return out.join(",\n    ");
    }
    case "neon": {
      const b = Math.max(2, o.blur || 10);
      return [`0 0 ${px(b * 0.2)} ${rgbString({ r: 255, g: 255, b: 255, a: 0.9 })}`, `0 0 ${px(b * 0.5)} ${rgbString(c)}`, `0 0 ${px(b)} ${rgbString(c)}`, `0 0 ${px(b * 2)} ${rgbString(c)}`, `0 0 ${px(b * 4)} ${rgbString(withAlpha(c, c.a * 0.6))}`].join(",\n    ");
    }
    case "outline": {
      const w = Math.max(1, Math.min(6, Math.round(o.depth)));
      const out: string[] = [];
      for (let a = 0; a < 16; a++) {
        const t = (a / 16) * Math.PI * 2;
        out.push(`${px(Math.round(Math.cos(t) * w * 100) / 100)} ${px(Math.round(Math.sin(t) * w * 100) / 100)} 0 ${rgbString(c)}`);
      }
      return out.join(",\n    ");
    }
    case "retro":
      /* Two hard offset copies: the colour, then a darker version of it further out. */
      return [step(Math.max(1, depth / 2), c), step(depth, mixOklab(c, { r: 0, g: 0, b: 0, a: 1 }, 0.45))].join(", ");
  }
}

/* ---------------- blobs ---------------- */

/**
 * An organic blob as an 8-value border-radius. `spread` (0–50) is how far each corner may move away from a
 * circle; the same seed always gives the same blob.
 */
export function blobRadius(seed: number, spread: number): string {
  const rnd = seeded(seed * 7919 + 17);
  const s = Math.min(45, Math.max(0, spread));
  const v = () => Math.round(50 - s + rnd() * 2 * s);
  const [a, b, c, d] = [v(), v(), v(), v()];
  return `${a}% ${100 - a}% ${100 - b}% ${b}% / ${c}% ${d}% ${100 - d}% ${100 - c}%`;
}

/** Parse, falling back to a default instead of throwing (for optional colour fields). */
export function colorOr(input: unknown, fallback: string): RGBA {
  try {
    return parseColor(String(input));
  } catch {
    return parseColor(fallback);
  }
}
