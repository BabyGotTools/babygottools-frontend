/**
 * SVG engines: a small XML parser and serializer (no DOM, so it runs anywhere), an optimizer, an inspector
 * with a safety report, and helpers for rasterising.
 */
import { parseColor, toHex } from "./color";

export interface SvgElement {
  type: "element";
  name: string;
  attrs: [string, string][];
  children: SvgNode[];
}
export type SvgNode = SvgElement | { type: "text"; text: string } | { type: "cdata"; text: string } | { type: "comment"; text: string };

const TOKEN = /<!--([\s\S]*?)-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE(?:[^>[]|\[[\s\S]*?\])*>|<\/\s*([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>/=]+))?)*)\s*(\/?)>|([^<]+)|(<)/gi;
const ATTR = /([\w:.-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>/=]+)))?/g;

const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e: string) => {
    const k = e.toLowerCase();
    if (k === "amp") return "&";
    if (k === "lt") return "<";
    if (k === "gt") return ">";
    if (k === "quot") return '"';
    if (k === "apos") return "'";
    const n = k.startsWith("#x") ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
    return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
  });
const encAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const encText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Parse SVG markup into a tree. Returns the root <svg> element; throws a readable error otherwise. */
export function parseSvg(src: string): SvgElement {
  const text = src.replace(/^﻿/, "");
  if (!text.trim()) throw new Error("Paste SVG code or choose an .svg file.");
  const root: SvgElement = { type: "element", name: "#root", attrs: [], children: [] };
  const stack: SvgElement[] = [root];
  TOKEN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN.exec(text))) {
    const top = stack[stack.length - 1];
    if (m[1] !== undefined) top.children.push({ type: "comment", text: m[1] });
    else if (m[2] !== undefined) top.children.push({ type: "cdata", text: m[2] });
    else if (m[3] !== undefined) {
      const name = m[3];
      const open = stack[stack.length - 1];
      if (open.name !== name) {
        /* Browsers reject mismatched tags, so say which one is wrong. */
        if (stack.some((e) => e.name === name)) throw new Error(`The <${open.name}> tag is never closed.`);
        throw new Error(`There's a closing </${name}> without a matching opening tag.`);
      }
      stack.length -= 1;
    } else if (m[4] !== undefined) {
      const attrs: [string, string][] = [];
      ATTR.lastIndex = 0;
      let a: RegExpExecArray | null;
      while ((a = ATTR.exec(m[5] ?? ""))) attrs.push([a[1], decode(a[2] ?? a[3] ?? a[4] ?? "")]);
      const el: SvgElement = { type: "element", name: m[4], attrs, children: [] };
      top.children.push(el);
      if (!m[6]) stack.push(el);
    } else if (m[7] !== undefined) top.children.push({ type: "text", text: decode(m[7]) });
    else if (m[8] !== undefined) throw new Error("The markup has a stray “<” that isn't part of a tag.");
  }
  if (stack.length > 1) throw new Error(`The <${stack[stack.length - 1].name}> tag is never closed.`);
  const svg = root.children.find((c): c is SvgElement => c.type === "element");
  if (!svg || localName(svg.name) !== "svg") throw new Error("This isn't an SVG: the first element must be <svg>.");
  return svg;
}

export const localName = (n: string) => (n.includes(":") ? n.split(":").pop()! : n).toLowerCase();
export const attr = (el: SvgElement, name: string) => el.attrs.find(([k]) => k === name)?.[1];

export function serialize(node: SvgNode, pretty = false, depth = 0): string {
  const pad = pretty ? "  ".repeat(depth) : "";
  const nl = pretty ? "\n" : "";
  if (node.type === "text") return pretty ? pad + encText(node.text.trim()) : encText(node.text);
  if (node.type === "cdata") return `${pad}<![CDATA[${node.text}]]>`;
  if (node.type === "comment") return `${pad}<!--${node.text}-->`;
  const attrs = node.attrs.map(([k, v]) => ` ${k}="${encAttr(v)}"`).join("");
  const kids = pretty ? node.children.filter((c) => c.type !== "text" || c.text.trim()) : node.children;
  if (!kids.length) return `${pad}<${node.name}${attrs}/>`;
  /* Text content must not get extra whitespace in pretty mode. */
  const inline = !pretty || kids.some((c) => c.type === "text");
  if (inline) return `${pad}<${node.name}${attrs}>${node.children.map((c) => serialize(c, false)).join("")}</${node.name}>`;
  return `${pad}<${node.name}${attrs}>${nl}${kids.map((c) => serialize(c, pretty, depth + 1)).join(nl)}${nl}${pad}</${node.name}>`;
}

function walk(el: SvgElement, fn: (e: SvgElement, parent: SvgElement | null) => void, parent: SvgElement | null = null) {
  fn(el, parent);
  for (const c of el.children) if (c.type === "element") walk(c, fn, el);
}

/* ---------------- optimizer ---------------- */

const EDITOR_PREFIXES = ["inkscape", "sodipodi", "sketch", "serif", "illustrator", "i", "x", "graph", "a", "dc", "cc", "rdf", "figma", "vectornator", "bx"];
const NUMERIC_ATTRS = new Set(["x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "stroke-width", "opacity", "fill-opacity", "stroke-opacity", "offset", "font-size", "fx", "fy", "stroke-miterlimit"]);
const COLOR_ATTRS = new Set(["fill", "stroke", "stop-color", "flood-color", "lighting-color", "color"]);
const TEXT_ELEMENTS = new Set(["text", "tspan", "textpath", "title", "desc", "style", "script"]);

export interface OptimizeOptions {
  precision: number;
  removeComments: boolean;
  removeMetadata: boolean;
  removeEditorData: boolean;
  removeTitle: boolean;
  removeDimensions: boolean;
  removeUnusedIds: boolean;
  shortenColors: boolean;
  collapseGroups: boolean;
  removeScripts: boolean;
  pretty: boolean;
}

export const DEFAULT_OPTIMIZE: OptimizeOptions = {
  precision: 2,
  removeComments: true,
  removeMetadata: true,
  removeEditorData: true,
  removeTitle: false,
  removeDimensions: false,
  removeUnusedIds: true,
  shortenColors: true,
  collapseGroups: true,
  removeScripts: true,
  pretty: false,
};

/** Round a number to `p` decimals and drop a leading zero: 0.500 → .5, -0.25 → -.25. */
export function roundNum(s: string, p: number): string {
  const n = Number(s);
  if (!Number.isFinite(n)) return s;
  let out = String(Math.round(n * 10 ** p) / 10 ** p);
  if (out === "-0") out = "0";
  return out.replace(/^(-?)0\./, "$1.");
}

/** Shorten path data: round numbers, drop spaces around commands and before minus signs. */
export function minifyPath(d: string, p: number): string {
  const tokens = d.match(/[a-df-z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) ?? [];
  let out = "";
  let prevNum: string | null = null;
  for (const t of tokens) {
    if (/^[a-df-z]$/i.test(t)) {
      out += t;
      prevNum = null;
      continue;
    }
    const v = roundNum(t, p);
    /* Two numbers need a space unless the next one starts with "-", or with "." after a number that already has a ".". */
    if (prevNum !== null && !(v.startsWith("-") || (v.startsWith(".") && prevNum.includes(".") && !/e/i.test(prevNum)))) out += " ";
    out += v;
    prevNum = v;
  }
  return out;
}

const numList = (s: string, p: number) =>
  s
    .trim()
    .split(/[\s,]+/)
    .map((x) => roundNum(x, p))
    .join(" ");

function shortColor(v: string): string {
  const t = v.trim();
  if (/^(none|currentcolor|inherit|transparent)$/i.test(t) || t.startsWith("url(")) return v;
  try {
    const c = parseColor(t);
    if (c.a < 1) return v;
    let hex = toHex(c);
    if (/^#([0-9a-f])\1([0-9a-f])\2([0-9a-f])\3$/i.test(hex)) hex = `#${hex[1]}${hex[3]}${hex[5]}`;
    return hex.length <= t.length ? hex : v;
  } catch {
    return v;
  }
}

const isEditorName = (n: string) => n.includes(":") && EDITOR_PREFIXES.includes(n.split(":")[0].toLowerCase());
const isEventAttr = (n: string) => /^on/i.test(localName(n));
const isJsUrl = (v: string) => /^\s*(javascript|vbscript):/i.test(v.replace(/[\s\0]/g, ""));

export interface OptimizeResult {
  output: string;
  before: number;
  after: number;
  removed: string[];
}

export function optimizeSvg(src: string, o: OptimizeOptions = DEFAULT_OPTIMIZE): OptimizeResult {
  const svg = parseSvg(src);
  const removed = new Map<string, number>();
  const note = (what: string) => removed.set(what, (removed.get(what) ?? 0) + 1);
  const p = Math.min(6, Math.max(0, Math.round(o.precision)));

  /* IDs that something refers to (url(#id), href="#id", aria-labelledby…) must stay. */
  const used = new Set<string>();
  const collect = (s: string) => {
    for (const m of s.matchAll(/url\(\s*['"]?#([^'")\s]+)/g)) used.add(m[1]);
    for (const m of s.matchAll(/(?:^|\s)#([\w:.-]+)/g)) used.add(m[1]);
  };
  walk(svg, (e) => {
    for (const [k, v] of e.attrs) {
      if (localName(k) === "href" && v.startsWith("#")) used.add(v.slice(1));
      else if (k === "aria-labelledby" || k === "aria-describedby") v.split(/\s+/).forEach((x) => used.add(x));
      else collect(v);
    }
    if (localName(e.name) === "style") for (const c of e.children) if (c.type !== "element") collect(c.text);
  });

  const usesXlink = { v: false };
  const clean = (el: SvgElement): SvgNode[] => {
    const ln = localName(el.name);
    if (o.removeEditorData && isEditorName(el.name)) return note("editor data"), [];
    if (o.removeMetadata && ln === "metadata") return note("metadata"), [];
    if (o.removeTitle && (ln === "title" || ln === "desc")) return note("title and description"), [];
    if (o.removeScripts && (ln === "script" || ln === "foreignobject")) return note("scripts and embedded HTML"), [];
    const textual = TEXT_ELEMENTS.has(ln);
    el.attrs = el.attrs.filter(([k, v]) => {
      const kl = k.toLowerCase();
      if (o.removeEditorData && (isEditorName(k) || (kl.startsWith("xmlns:") && EDITOR_PREFIXES.includes(kl.slice(6))) || kl === "data-name" || kl === "enable-background")) return note("editor data"), false;
      if (o.removeScripts && (isEventAttr(k) || isJsUrl(v))) return note("scripts and embedded HTML"), false;
      if (o.removeUnusedIds && kl === "id" && !used.has(v)) return note("unused ids"), false;
      if (el === svg && (kl === "version" || kl === "xml:space" || kl === "baseprofile")) return note("unneeded root attributes"), false;
      if (el === svg && o.removeDimensions && (kl === "width" || kl === "height") && attr(svg, "viewBox")) return note("width and height"), false;
      if (k.startsWith("xlink:")) usesXlink.v = true;
      return true;
    });
    el.attrs = el.attrs.map(([k, v]) => {
      const kl = localName(k);
      if (kl === "d") return [k, minifyPath(v, p)];
      if (kl === "points" || kl === "viewbox") return [k, numList(v, p)];
      if (NUMERIC_ATTRS.has(kl) && /^-?[\d.]+(e[-+]?\d+)?$/i.test(v.trim())) return [k, roundNum(v.trim(), p)];
      if (o.shortenColors && COLOR_ATTRS.has(kl)) return [k, shortColor(v)];
      if (kl === "style") return [k, v.replace(/\s*([:;])\s*/g, "$1").replace(/;$/, "").trim()];
      return [k, v];
    });
    const kids: SvgNode[] = [];
    for (const c of el.children) {
      if (c.type === "comment") {
        if (o.removeComments) note("comments");
        else kids.push(c);
      } else if (c.type === "text") {
        if (textual) kids.push(c);
        else if (c.text.trim()) kids.push({ type: "text", text: c.text.trim() });
      } else if (c.type === "cdata") kids.push(ln === "style" ? { type: "cdata", text: c.text.replace(/\s+/g, " ").trim() } : c);
      else kids.push(...clean(c));
    }
    if (ln === "style") {
      el.children = kids.map((k) => (k.type === "text" ? { type: "text", text: k.text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{}:;,])\s*/g, "$1").trim() } : k));
    } else el.children = kids;
    if (el !== svg && o.collapseGroups && (ln === "g" || ln === "defs") && !el.children.length) return note("empty groups"), [];
    if (el !== svg && o.collapseGroups && ln === "g" && !el.attrs.length) return note("empty groups"), el.children;
    return [el];
  };
  clean(svg);
  if (!usesXlink.v) {
    const before = svg.attrs.length;
    svg.attrs = svg.attrs.filter(([k]) => k !== "xmlns:xlink");
    if (svg.attrs.length < before) note("unneeded root attributes");
  }
  if (!attr(svg, "xmlns")) svg.attrs.unshift(["xmlns", "http://www.w3.org/2000/svg"]);
  const output = serialize(svg, o.pretty);
  const size = (s: string) => new TextEncoder().encode(s).length;
  return { output, before: size(src), after: size(output), removed: [...removed].map(([k, n]) => `${k} (${n})`) };
}

/* ---------------- inspector ---------------- */

export interface SvgIssue {
  level: "danger" | "warning" | "info";
  text: string;
}

export interface SvgReport {
  width?: string;
  height?: string;
  viewBox?: string;
  /** Intrinsic size in px, for rasterising (from width/height, else the viewBox, else 300 × 150). */
  size: { w: number; h: number };
  ratio: string;
  elements: number;
  counts: [string, number][];
  colors: string[];
  fonts: string[];
  issues: SvgIssue[];
  title?: string;
  bytes: number;
}

const toPxLen = (v: string | undefined): number | null => {
  if (!v) return null;
  const m = v.trim().match(/^([\d.]+)(px|pt|pc|in|cm|mm)?$/i);
  if (!m) return null;
  const n = parseFloat(m[1]);
  const mult: Record<string, number> = { px: 1, pt: 96 / 72, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4 };
  return n * mult[(m[2] ?? "px").toLowerCase()];
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

export function inspectSvg(src: string): SvgReport {
  const svg = parseSvg(src);
  const counts = new Map<string, number>();
  const colors = new Set<string>();
  const fonts = new Set<string>();
  const issues: SvgIssue[] = [];
  const flag = (level: SvgIssue["level"], text: string) => {
    if (!issues.some((i) => i.text === text)) issues.push({ level, text });
  };
  let elements = 0;
  let title: string | undefined;
  walk(svg, (e) => {
    elements++;
    const ln = localName(e.name);
    counts.set(ln, (counts.get(ln) ?? 0) + 1);
    if (ln === "title" && !title) title = e.children.map((c) => (c.type === "element" ? "" : c.text)).join("").trim();
    if (ln === "script") flag("danger", "Contains a <script>: it can run code when the SVG is opened directly or inlined in a page.");
    if (ln === "foreignobject") flag("warning", "Contains <foreignObject>, which embeds HTML (and possibly forms or scripts) inside the SVG.");
    if (isEditorName(e.name)) flag("info", "Contains editor data (Inkscape, Illustrator, Sketch…). The SVG Optimizer removes it.");
    if (ln === "style") for (const c of e.children) if (c.type !== "element" && /@import|url\(\s*['"]?https?:/i.test(c.text)) flag("warning", "Its CSS loads files from another site.");
    for (const [k, v] of e.attrs) {
      const kl = localName(k);
      if (isEventAttr(k)) flag("danger", `Has an event handler (${k}) that runs code when someone interacts with it.`);
      if (isJsUrl(v)) flag("danger", `Has a javascript: link (${k}).`);
      if (kl === "href" && /^https?:/i.test(v)) flag(ln === "a" ? "info" : "warning", ln === "a" ? "Contains links to other sites." : `Loads an external file (${v.slice(0, 60)}${v.length > 60 ? "…" : ""}).`);
      if (kl === "href" && /^data:/i.test(v) && ln === "image") flag("info", "Embeds a raster image (data: URL), which can make the file large.");
      if (COLOR_ATTRS.has(kl) && v && !/^(none|inherit|currentcolor)$/i.test(v) && !v.startsWith("url(")) {
        try {
          colors.add(toHex(parseColor(v)));
        } catch {
          /* not a colour we can read */
        }
      }
      if (kl === "font-family") v.split(",").forEach((f) => fonts.add(f.trim().replace(/^['"]|['"]$/g, "")));
      if (kl === "style") {
        for (const m of v.matchAll(/(?:^|;)\s*(fill|stroke|stop-color|color)\s*:\s*([^;]+)/gi)) {
          try {
            colors.add(toHex(parseColor(m[2])));
          } catch {
            /* skip */
          }
        }
        const ff = v.match(/font-family\s*:\s*([^;]+)/i);
        if (ff) ff[1].split(",").forEach((f) => fonts.add(f.trim().replace(/^['"]|['"]$/g, "")));
      }
    }
  });
  const width = attr(svg, "width");
  const height = attr(svg, "height");
  const viewBox = attr(svg, "viewBox");
  const vb = viewBox?.trim().split(/[\s,]+/).map(Number);
  const vbOk = vb && vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0;
  if (viewBox && !vbOk) flag("warning", "The viewBox isn't valid (it needs four numbers with a positive width and height).");
  if (!viewBox) flag("info", "No viewBox: the SVG won't scale cleanly when you change its size with CSS.");
  if (!title && !attr(svg, "aria-label")) flag("info", "No <title> or aria-label: screen readers have no name for it if it's meaningful (add role=\"img\" and a title).");
  let w = toPxLen(width);
  let h = toPxLen(height);
  if (vbOk) {
    if (w === null && h === null) {
      w = vb![2];
      h = vb![3];
    } else if (w === null) w = (h! * vb![2]) / vb![3];
    else if (h === null) h = (w * vb![3]) / vb![2];
  }
  const size = { w: Math.max(1, Math.round(w ?? 300)), h: Math.max(1, Math.round(h ?? 150)) };
  const g = gcd(size.w, size.h);
  const ratio = size.w / g <= 50 ? `${size.w / g}:${size.h / g}` : `${(size.w / size.h).toFixed(3)}:1`;
  if (!issues.some((i) => i.level === "danger" || i.level === "warning")) issues.unshift({ level: "info", text: "No scripts, event handlers or external files: safe to use." });
  return {
    width,
    height,
    viewBox,
    size,
    ratio,
    elements,
    counts: [...counts].sort((a, b) => b[1] - a[1]),
    colors: [...colors].slice(0, 64),
    fonts: [...fonts].filter(Boolean),
    issues,
    title,
    bytes: new TextEncoder().encode(src).length,
  };
}

/** The SVG with explicit pixel width and height on the root (browsers draw size-less SVGs at 300 × 150). */
export function withSize(src: string, w: number, h: number): string {
  const svg = parseSvg(src);
  const vb = attr(svg, "viewBox");
  const ow = toPxLen(attr(svg, "width"));
  const oh = toPxLen(attr(svg, "height"));
  svg.attrs = svg.attrs.filter(([k]) => k !== "width" && k !== "height");
  if (!vb && ow && oh) svg.attrs.push(["viewBox", `0 0 ${ow} ${oh}`]);
  svg.attrs.push(["width", String(Math.round(w))], ["height", String(Math.round(h))]);
  if (!attr(svg, "xmlns")) svg.attrs.unshift(["xmlns", "http://www.w3.org/2000/svg"]);
  return serialize(svg);
}

export const SAMPLE_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generator: Example Editor 1.0 -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" width="240px" height="240px" viewBox="0 0 240 240" inkscape:version="1.3">
  <metadata>Created with an editor</metadata>
  <title>Badge</title>
  <g id="layer1" inkscape:label="Layer 1">
    <circle id="circle12" cx="120.000000" cy="120.000000" r="100.000000" fill="#FFFFFF" stroke="rgb(79, 70, 229)" stroke-width="12.00000"/>
    <path id="path34" d="M 80.00000 125.00000 L 108.50000 153.25000 L 162.00000 92.00000" fill="none" stroke="#4F46E5" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
    <g></g>
  </g>
</svg>`;
