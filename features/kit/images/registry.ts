/**
 * The effects and film looks the Image Effects and Image Filters tools offer, with their controls.
 * A preset page (Grayscale, Sepia…) opens the same editor with one effect chosen.
 */
import * as fx from "./effects";
import type { Px } from "./effects";

export type Param =
  | { key: string; label: string; type: "range"; min: number; max: number; step?: number; default: number; suffix?: string; hint?: string }
  | { key: string; label: string; type: "color"; default: string }
  | { key: string; label: string; type: "toggle"; default: boolean };

export type Values = Record<string, number | string | boolean>;

export interface Effect {
  id: string;
  label: string;
  /** One short line shown under the picker. */
  note: string;
  params: Param[];
  apply: (s: Px, v: Values) => Px;
  /** Effects that read neighbouring pixels are sized to the image, so the preview scales them down to match. */
  scaled?: string[];
}

const n = (v: Values, k: string) => Number(v[k]);
const c = (v: Values, k: string) => String(v[k]);
const b = (v: Values, k: string) => Boolean(v[k]);
const amount = (d = 100): Param => ({ key: "amount", label: "Strength", type: "range", min: 0, max: 100, default: d, suffix: "%" });

export const EFFECTS: Effect[] = [
  { id: "grayscale", label: "Grayscale", note: "Black and white using perceived brightness.", params: [amount()], apply: (s, v) => fx.grayscale(s, n(v, "amount") / 100) },
  { id: "sepia", label: "Sepia", note: "Warm brown vintage tones.", params: [amount()], apply: (s, v) => fx.sepia(s, n(v, "amount") / 100) },
  { id: "invert", label: "Invert", note: "A colour negative.", params: [amount()], apply: (s, v) => fx.invert(s, n(v, "amount") / 100) },
  {
    id: "threshold",
    label: "Black & white threshold",
    note: "Every pixel becomes pure black or pure white.",
    params: [
      { key: "cutoff", label: "Cutoff", type: "range", min: 1, max: 254, default: 128, hint: "Pixels brighter than this turn white." },
      { key: "dither", label: "Dither (dots that keep shading)", type: "toggle", default: false },
      { key: "dark", label: "Dark colour", type: "color", default: "#000000" },
      { key: "light", label: "Light colour", type: "color", default: "#ffffff" },
    ],
    apply: (s, v) => fx.threshold(s, n(v, "cutoff"), b(v, "dither"), c(v, "dark"), c(v, "light")),
  },
  { id: "posterize", label: "Posterize", note: "Fewer colour levels, for a flat poster look.", params: [{ key: "levels", label: "Levels per colour", type: "range", min: 2, max: 16, default: 4 }], apply: (s, v) => fx.posterize(s, n(v, "levels")) },
  { id: "solarize", label: "Solarize", note: "Bright areas invert, for surreal tones.", params: [{ key: "at", label: "Threshold", type: "range", min: 0, max: 255, default: 128 }], apply: (s, v) => fx.solarize(s, n(v, "at")) },
  {
    id: "gamma",
    label: "Gamma correction",
    note: "Brighten or darken the midtones without clipping black or white.",
    params: [{ key: "gamma", label: "Gamma", type: "range", min: 0.2, max: 3, step: 0.05, default: 1.4, hint: "Above 1 brightens midtones, below 1 darkens them." }],
    apply: (s, v) => fx.gamma(s, n(v, "gamma")),
  },
  {
    id: "hue",
    label: "Hue shift",
    note: "Rotate every colour around the colour wheel.",
    params: [
      { key: "degrees", label: "Hue", type: "range", min: -180, max: 180, default: 90, suffix: "°" },
      { key: "saturation", label: "Saturation", type: "range", min: 0, max: 200, default: 100, suffix: "%" },
    ],
    apply: (s, v) => fx.hueShift(s, n(v, "degrees"), n(v, "saturation")),
  },
  {
    id: "colorize",
    label: "Colorize",
    note: "Tint the whole image with one colour.",
    params: [{ key: "color", label: "Colour", type: "color", default: "#2563eb" }, amount(100)],
    apply: (s, v) => fx.colorize(s, c(v, "color"), n(v, "amount") / 100),
  },
  {
    id: "duotone",
    label: "Duotone",
    note: "Shadows in one colour, highlights in another.",
    params: [
      { key: "shadow", label: "Shadows", type: "color", default: "#1e1b4b" },
      { key: "highlight", label: "Highlights", type: "color", default: "#fbbf24" },
      { key: "contrast", label: "Contrast", type: "range", min: -50, max: 100, default: 10, suffix: "%" },
    ],
    apply: (s, v) => fx.duotone(s, c(v, "shadow"), c(v, "highlight"), n(v, "contrast")),
  },
  { id: "blur", label: "Blur", note: "Soft Gaussian blur over the whole image.", params: [{ key: "radius", label: "Radius", type: "range", min: 1, max: 80, default: 10, suffix: "px" }], apply: (s, v) => fx.blur(s, n(v, "radius")), scaled: ["radius"] },
  {
    id: "sharpen",
    label: "Sharpen",
    note: "Crisper detail with an unsharp mask.",
    params: [
      { key: "amount", label: "Amount", type: "range", min: 10, max: 300, default: 120, suffix: "%" },
      { key: "radius", label: "Radius", type: "range", min: 0.5, max: 5, step: 0.5, default: 1.5, suffix: "px" },
    ],
    apply: (s, v) => fx.sharpen(s, n(v, "amount"), n(v, "radius")),
    scaled: ["radius"],
  },
  {
    id: "edges",
    label: "Edge detection",
    note: "Outlines found with a Sobel filter.",
    params: [
      { key: "strength", label: "Strength", type: "range", min: 20, max: 400, default: 150, suffix: "%" },
      { key: "dark", label: "Dark lines on white", type: "toggle", default: true },
    ],
    apply: (s, v) => fx.edges(s, n(v, "strength"), b(v, "dark")),
  },
  {
    id: "emboss",
    label: "Emboss",
    note: "A raised, stamped relief.",
    params: [
      { key: "strength", label: "Depth", type: "range", min: 20, max: 400, default: 120, suffix: "%" },
      { key: "color", label: "Keep colours", type: "toggle", default: false },
    ],
    apply: (s, v) => fx.emboss(s, n(v, "strength"), b(v, "color")),
  },
  {
    id: "grain",
    label: "Film grain",
    note: "Analog noise, strongest in the midtones.",
    params: [
      { key: "amount", label: "Amount", type: "range", min: 0, max: 100, default: 30, suffix: "%" },
      { key: "size", label: "Grain size", type: "range", min: 1, max: 4, default: 1, suffix: "px" },
      { key: "mono", label: "Monochrome grain", type: "toggle", default: true },
    ],
    apply: (s, v) => fx.grain(s, n(v, "amount"), n(v, "size"), b(v, "mono")),
    scaled: ["size"],
  },
  {
    id: "vignette",
    label: "Vignette",
    note: "Darker edges that draw the eye to the centre.",
    params: [
      { key: "amount", label: "Strength", type: "range", min: 0, max: 100, default: 60, suffix: "%" },
      { key: "size", label: "Clear centre", type: "range", min: 0, max: 90, default: 45, suffix: "%" },
      { key: "color", label: "Colour", type: "color", default: "#000000" },
    ],
    apply: (s, v) => fx.vignette(s, n(v, "amount"), n(v, "size"), c(v, "color")),
  },
  {
    id: "halftone",
    label: "Halftone",
    note: "Comic-style printed dots.",
    params: [
      { key: "cell", label: "Dot spacing", type: "range", min: 4, max: 60, default: 12, suffix: "px" },
      { key: "angle", label: "Screen angle", type: "range", min: 0, max: 90, default: 45, suffix: "°" },
      { key: "colorDots", label: "Coloured dots", type: "toggle", default: false },
      { key: "ink", label: "Ink", type: "color", default: "#111111" },
      { key: "paper", label: "Paper", type: "color", default: "#ffffff" },
    ],
    apply: (s, v) => fx.halftone(s, n(v, "cell"), n(v, "angle"), c(v, "ink"), c(v, "paper"), b(v, "colorDots")),
    scaled: ["cell"],
  },
  {
    id: "pixelate",
    label: "Pixel art",
    note: "Big square blocks for a retro pixel look.",
    params: [
      { key: "block", label: "Block size", type: "range", min: 2, max: 80, default: 14, suffix: "px" },
      { key: "levels", label: "Colour levels (0 = all)", type: "range", min: 0, max: 8, default: 0 },
    ],
    apply: (s, v) => fx.pixelate(s, n(v, "block"), n(v, "levels")),
    scaled: ["block"],
  },
  {
    id: "sketch",
    label: "Pencil sketch",
    note: "A pencil drawing made from the photo.",
    params: [
      { key: "detail", label: "Line width", type: "range", min: 1, max: 30, default: 8, suffix: "px" },
      { key: "darkness", label: "Darkness", type: "range", min: 20, max: 100, default: 100, suffix: "%" },
    ],
    apply: (s, v) => fx.sketch(s, n(v, "detail"), n(v, "darkness")),
    scaled: ["detail"],
  },
];

export const effectById = (id: string) => EFFECTS.find((e) => e.id === id);

export const defaults = (e: Effect): Values => Object.fromEntries(e.params.map((p) => [p.key, p.default]));

/**
 * Run an effect at a preview scale. Pixel-sized settings (blur radius, block size…) are multiplied by the
 * scale so the small preview looks like the full-size download.
 */
export function runEffect(e: Effect, s: Px, v: Values, scale = 1): Px {
  if (scale === 1 || !e.scaled) return e.apply(s, v);
  const sv = { ...v };
  for (const k of e.scaled) sv[k] = Math.max(e.id === "pixelate" || e.id === "halftone" ? 1 : 0.5, Number(v[k]) * scale);
  return e.apply(s, sv);
}

/* ------------------------------------ film looks ------------------------------------ */

export interface Look {
  id: string;
  label: string;
  apply: (s: Px) => Px;
}

export const LOOKS: Look[] = [
  { id: "noir", label: "Noir", apply: (s) => fx.adjust(fx.grayscale(s), { contrast: 35, brightness: -6 }) },
  { id: "silver", label: "Silver", apply: (s) => fx.adjust(fx.grayscale(s), { contrast: -10, fade: 12, brightness: 6 }) },
  { id: "warm", label: "Warm", apply: (s) => fx.adjust(s, { temperature: 45, saturation: 10, brightness: 3 }) },
  { id: "cool", label: "Cool", apply: (s) => fx.adjust(s, { temperature: -40, tint: -5 }) },
  { id: "matte", label: "Matte", apply: (s) => fx.adjust(s, { fade: 30, contrast: -18, saturation: -12 }) },
  { id: "vivid", label: "Vivid", apply: (s) => fx.adjust(s, { saturation: 45, contrast: 15 }) },
  { id: "faded", label: "Faded film", apply: (s) => fx.adjust(s, { fade: 22, saturation: -30, temperature: 12, contrast: -8 }) },
  { id: "vintage", label: "Vintage", apply: (s) => fx.vignette(fx.adjust(fx.sepia(s, 0.45), { fade: 18, contrast: -6 }), 35, 50) },
  { id: "chrome", label: "Chrome", apply: (s) => fx.adjust(s, { contrast: 25, saturation: 20, tint: 6, temperature: -8 }) },
  { id: "golden", label: "Golden hour", apply: (s) => fx.adjust(s, { temperature: 70, tint: 12, saturation: 15, brightness: 5 }) },
  { id: "teal", label: "Teal & orange", apply: (s) => tealOrange(s) },
  { id: "drama", label: "Drama", apply: (s) => fx.vignette(fx.adjust(s, { contrast: 40, saturation: -15, brightness: -5 }), 45, 40) },
];

/** Cinema grade: shadows pushed to teal, highlights to orange. */
function tealOrange(s: Px): Px {
  const tinted = fx.duotone(s, "#0f3d47", "#ffb36b", 0);
  return fx.adjust(fx.mix(s, tinted, 0.35), { contrast: 12, saturation: 10 });
}

export const lookById = (id: string) => LOOKS.find((l) => l.id === id);
