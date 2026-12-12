/** Units and typography engines for the Design tools: px/rem/em, viewport units, clamp(), type and spacing scales. Pure functions. */
import { fmt } from "./color";

export type LengthUnit = "px" | "rem" | "em" | "pt" | "pc" | "%" | "in" | "cm" | "mm" | "vw" | "vh";

/** px per unit. `%` and `em` are relative to the parent font size; vw/vh to the viewport. */
export function toPx(value: number, unit: LengthUnit, ctx: { root: number; parent: number; vw?: number; vh?: number }): number {
  switch (unit) {
    case "px":
      return value;
    case "rem":
      return value * ctx.root;
    case "em":
      return value * ctx.parent;
    case "%":
      return (value / 100) * ctx.parent;
    case "pt":
      return (value * 96) / 72;
    case "pc":
      return value * 16;
    case "in":
      return value * 96;
    case "cm":
      return (value * 96) / 2.54;
    case "mm":
      return (value * 96) / 25.4;
    case "vw":
      return (value / 100) * (ctx.vw ?? 1440);
    case "vh":
      return (value / 100) * (ctx.vh ?? 900);
  }
}
export function fromPx(px: number, unit: LengthUnit, ctx: { root: number; parent: number; vw?: number; vh?: number }): number {
  return px / toPx(1, unit, ctx);
}

/** Format a CSS length, trimming zeros: 1.5rem, 0.875rem, 24px. */
export const len = (n: number, unit: string, d = 4) => `${fmt(n, d)}${unit}`;

/* ---------------- viewport units ---------------- */

export type ViewportUnit = "vw" | "vh" | "vmin" | "vmax" | "svh" | "lvh" | "dvh";
export function viewportPx(value: number, unit: ViewportUnit, w: number, h: number): number {
  const base = unit === "vw" ? w : unit === "vmin" ? Math.min(w, h) : unit === "vmax" ? Math.max(w, h) : h;
  return (value / 100) * base;
}

export const VIEWPORTS: { id: string; label: string; w: number; h: number }[] = [
  { id: "iphone-se", label: "iPhone SE (375 × 667)", w: 375, h: 667 },
  { id: "iphone", label: "iPhone 15 (393 × 852)", w: 393, h: 852 },
  { id: "android", label: "Android phone (412 × 915)", w: 412, h: 915 },
  { id: "ipad", label: "iPad (820 × 1180)", w: 820, h: 1180 },
  { id: "laptop", label: "Laptop (1366 × 768)", w: 1366, h: 768 },
  { id: "desktop", label: "Desktop (1440 × 900)", w: 1440, h: 900 },
  { id: "fullhd", label: "Full HD (1920 × 1080)", w: 1920, h: 1080 },
];

/* ---------------- clamp() ---------------- */

export interface ClampInput {
  minSize: number;
  maxSize: number;
  minVw: number;
  maxVw: number;
  /** px per rem. */
  root: number;
  unit: "rem" | "px";
}
export interface ClampOutput {
  css: string;
  /** The middle value: intercept + slope·vw. */
  preferred: string;
  slopeVw: number;
  interceptPx: number;
  /** Size at a viewport width, as the browser would compute it. */
  at: (vw: number) => number;
}

/**
 * A clamp() that grows linearly from minSize at minVw to maxSize at maxVw and stays fixed outside.
 * The preferred value mixes rem and vw so it still follows the user's font-size setting.
 */
export function clampFor({ minSize, maxSize, minVw, maxVw, root, unit }: ClampInput): ClampOutput {
  if (![minSize, maxSize, minVw, maxVw, root].every(Number.isFinite)) throw new Error("Enter numbers in every field.");
  if (root <= 0) throw new Error("The root font size must be above 0.");
  if (maxVw <= minVw) throw new Error("The largest viewport must be wider than the smallest.");
  const slope = (maxSize - minSize) / (maxVw - minVw);
  const intercept = minSize - slope * minVw;
  const u = (px: number) => (unit === "rem" ? len(px / root, "rem") : len(px, "px", 2));
  const lo = Math.min(minSize, maxSize);
  const hi = Math.max(minSize, maxSize);
  const slopeVw = slope * 100;
  const sign = slopeVw < 0 ? " - " : " + ";
  const preferred = slope === 0 ? u(intercept) : `${u(intercept)}${sign}${fmt(Math.abs(slopeVw), 4)}vw`;
  return {
    css: slope === 0 ? u(minSize) : `clamp(${u(lo)}, ${preferred}, ${u(hi)})`,
    preferred,
    slopeVw,
    interceptPx: intercept,
    at: (vw) => Math.min(hi, Math.max(lo, intercept + slope * vw)),
  };
}

/* ---------------- type scale ---------------- */

export const SCALE_RATIOS: { value: string; label: string }[] = [
  { value: "1.067", label: "1.067 Minor second" },
  { value: "1.125", label: "1.125 Major second" },
  { value: "1.2", label: "1.2 Minor third" },
  { value: "1.25", label: "1.25 Major third" },
  { value: "1.333", label: "1.333 Perfect fourth" },
  { value: "1.414", label: "1.414 Augmented fourth" },
  { value: "1.5", label: "1.5 Perfect fifth" },
  { value: "1.618", label: "1.618 Golden ratio" },
];

export interface ScaleStep {
  step: number;
  name: string;
  px: number;
}

const UP_NAMES = ["base", "lg", "xl", "2xl", "3xl", "4xl", "5xl", "6xl", "7xl", "8xl", "9xl"];
const DOWN_NAMES = ["base", "sm", "xs", "2xs", "3xs", "4xs"];

/** base × ratio^n for n from -down to +up. */
export function typeScale(base: number, ratio: number, up: number, down: number, naming: "tshirt" | "step" | "heading"): ScaleStep[] {
  if (!(base > 0)) throw new Error("The base size must be above 0.");
  if (!(ratio > 1)) throw new Error("The ratio must be above 1.");
  const out: ScaleStep[] = [];
  for (let n = up; n >= -down; n--) {
    let name: string;
    if (naming === "step") name = n === 0 ? "step-0" : n > 0 ? `step-${n}` : `step--${-n}`;
    else if (naming === "heading") {
      /* The top step is h1; with more than six steps up, the ones above h1 become display sizes. */
      const level = up <= 6 ? up - n + 1 : 7 - n;
      name = n > 0 ? (level >= 1 ? `h${level}` : `display-${1 - level}`) : n === 0 ? "body" : n === -1 ? "small" : `small-${-n}`;
    }
    else name = n >= 0 ? (UP_NAMES[n] ?? `${n - 1}xl`) : (DOWN_NAMES[-n] ?? `${-n - 1}xs`);
    out.push({ step: n, name, px: base * ratio ** n });
  }
  return out;
}

export type TokenFormat = "css" | "scss" | "tailwind" | "json";

/** Turn named sizes into tokens in the chosen format. */
export function tokens(prefix: string, items: { name: string; value: string }[], format: TokenFormat): string {
  const key = (n: string) => (prefix ? `${prefix}-${n}` : n);
  switch (format) {
    case "css":
      return `:root {\n${items.map((i) => `  --${key(i.name)}: ${i.value};`).join("\n")}\n}`;
    case "scss":
      return items.map((i) => `$${key(i.name)}: ${i.value};`).join("\n");
    case "tailwind":
      /* Tailwind v4 reads theme variables from CSS. */
      return `@theme {\n${items.map((i) => `  --${key(i.name)}: ${i.value};`).join("\n")}\n}`;
    case "json":
      return JSON.stringify(Object.fromEntries(items.map((i) => [i.name, i.value])), null, 2);
  }
}

/* ---------------- spacing ---------------- */

export type SpacingMethod = "linear" | "tshirt" | "geometric" | "fibonacci";

export interface SpacingStep {
  name: string;
  px: number;
}

/** A spacing scale built on a base unit. */
export function spacingScale(base: number, method: SpacingMethod, steps: number, ratio = 1.5): SpacingStep[] {
  if (!(base > 0)) throw new Error("The base unit must be above 0.");
  const n = Math.min(30, Math.max(1, Math.round(steps)));
  switch (method) {
    case "linear":
      return Array.from({ length: n + 1 }, (_, i) => ({ name: String(i), px: base * i }));
    case "tshirt": {
      const mult = [0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32];
      const names = ["3xs", "2xs", "xs", "sm", "md", "lg", "xl", "2xl", "3xl", "4xl", "5xl", "6xl", "7xl"];
      return mult.slice(0, Math.min(n, mult.length)).map((m, i) => ({ name: names[i], px: base * m }));
    }
    case "geometric":
      return Array.from({ length: n }, (_, i) => ({ name: String(i + 1), px: base * ratio ** i }));
    case "fibonacci": {
      const f = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233];
      return f.slice(0, Math.min(n, f.length)).map((m, i) => ({ name: String(i + 1), px: base * m }));
    }
  }
}

/* ---------------- grid snapping ---------------- */

export type SnapMode = "nearest" | "up" | "down";
export function snap(value: number, grid: number, mode: SnapMode): number {
  if (!(grid > 0)) throw new Error("The grid size must be above 0.");
  const q = value / grid;
  /* Avoid floating error turning 24/8 into 3.0000000004 → rounding up to 4. */
  const r = Math.round(q * 1e9) / 1e9;
  const k = mode === "up" ? Math.ceil(r) : mode === "down" ? Math.floor(r) : Math.round(r);
  return k * grid;
}

/** Numbers in free text: "13, 22px 37.5" → [13, 22, 37.5]. */
export function numbersIn(text: string): number[] {
  return (text.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
}

/* ---------------- golden ratio ---------------- */

export const PHI = (1 + Math.sqrt(5)) / 2;
